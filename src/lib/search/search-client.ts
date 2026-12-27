import { navigate } from "astro:transitions/client";
import {
  formatResultCount,
  isSafeResultUrl,
  normalizeResultUrl,
  type PagefindModule,
  type PagefindResultData,
} from "./search-results";

const MAX_RESULTS = 10;

function readBooleanProperty(value: object, key: string): boolean | undefined {
  const candidate: unknown = Reflect.get(value, key);
  return typeof candidate === "boolean" ? candidate : undefined;
}

function isPagefindModule(value: unknown): value is PagefindModule {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "init") === "function" &&
    typeof Reflect.get(value, "search") === "function"
  );
}

function appendSanitizedExcerpt(target: HTMLElement, excerpt: string): void {
  const parsed = new DOMParser().parseFromString(excerpt, "text/html");
  for (const node of Array.from(parsed.body.childNodes)) {
    appendSanitizedNode(target, node);
  }
}

function appendSanitizedNode(target: HTMLElement, node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    target.append(document.createTextNode(node.textContent ?? ""));
    return;
  }

  if (node instanceof Element && node.tagName === "MARK") {
    const mark = document.createElement("mark");
    mark.textContent = node.textContent ?? "";
    target.append(mark);
    return;
  }

  for (const child of Array.from(node.childNodes)) {
    appendSanitizedNode(target, child);
  }
}

class SearchController {
  private dialogRoot: HTMLElement;
  private isOpen = false;
  private query = "";
  private results: PagefindResultData[] = [];
  private isSearching = false;
  private isSearchUnavailable = false;
  private totalResults = 0;
  private selectedIndex = -1;
  private pagefind: PagefindModule | null = null;
  private searchRequestId = 0;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private initPromise: Promise<void> | null = null;
  private onKeydownBound: (e: KeyboardEvent) => void;

  private el: {
    input: HTMLInputElement | null;
    list: HTMLDivElement | null;
    status: HTMLDivElement | null;
    count: HTMLSpanElement | null;
    empty: HTMLDivElement | null;
    unavailable: HTMLDivElement | null;
    hint: HTMLDivElement | null;
    spinner: HTMLDivElement | null;
    escBtn: HTMLButtonElement | null;
  };

  constructor(dialogRoot: HTMLElement) {
    this.dialogRoot = dialogRoot;
    const content = dialogRoot.querySelector<HTMLElement>(
      '[data-slot="dialog-content"]',
    );
    this.el = this.queryElements(content);
    this.onKeydownBound = this.onKeydown.bind(this);
  }

  public init() {
    this.setupEventListeners();
    this.exposeGlobalMethods();
  }

  private queryElements(content: HTMLElement | null) {
    if (!content) {
      return {
        input: null,
        list: null,
        status: null,
        count: null,
        empty: null,
        unavailable: null,
        hint: null,
        spinner: null,
        escBtn: null,
      };
    }

    return {
      input: content.querySelector<HTMLInputElement>("[data-search-input]"),
      list: content.querySelector<HTMLDivElement>("[data-search-list]"),
      status: content.querySelector<HTMLDivElement>("[data-search-status]"),
      count: content.querySelector<HTMLSpanElement>("[data-search-count]"),
      empty: content.querySelector<HTMLDivElement>("[data-search-empty]"),
      unavailable: content.querySelector<HTMLDivElement>(
        "[data-search-unavailable]",
      ),
      hint: content.querySelector<HTMLDivElement>("[data-search-hint]"),
      spinner: content.querySelector<HTMLDivElement>("[data-search-spinner]"),
      escBtn: content.querySelector<HTMLButtonElement>("[data-search-esc]"),
    };
  }

  private setupEventListeners() {
    this.dialogRoot.addEventListener("dialog:change", (event) => {
      if (!(event instanceof CustomEvent)) return;
      const detail: unknown = event.detail;
      if (typeof detail !== "object" || detail === null) return;
      const isOpen = readBooleanProperty(detail, "open");
      if (isOpen === undefined) return;
      this.isOpen = isOpen;
      if (this.isOpen) {
        requestAnimationFrame(() => this.el.input?.focus());
      } else {
        this.reset();
      }
    });

    document.addEventListener("keydown", this.onKeydownBound);
    this.el.escBtn?.addEventListener("click", () => this.emit("close"));
    this.el.input?.addEventListener("input", (e) => {
      if (!(e.currentTarget instanceof HTMLInputElement)) return;
      this.query = e.currentTarget.value;
      this.handleSearch();
    });
    this.el.list?.addEventListener(
      "mouseover",
      this.onListMouseover.bind(this),
    );
    this.el.list?.addEventListener("click", (event) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest("[data-search-result]")) {
        this.closeSearch();
      }
    });
  }

  private exposeGlobalMethods() {
    window.__openSearch = () => this.openSearch();
    window.__closeSearch = () => this.closeSearch();
  }

  public cleanup() {
    document.removeEventListener("keydown", this.onKeydownBound);
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
  }

  private emit(action: "open" | "close") {
    this.dialogRoot.dispatchEvent(
      new CustomEvent("dialog:set", {
        detail: { open: action === "open" },
      }),
    );
  }

  private async initPagefind(): Promise<void> {
    const pagefindPath = `${import.meta.env.BASE_URL}pagefind/pagefind.js`;
    const loaded: unknown = await import(/* @vite-ignore */ pagefindPath);
    if (!isPagefindModule(loaded)) {
      throw new Error("Pagefind module is missing init/search functions");
    }
    this.pagefind = loaded;
    await this.pagefind.init();
  }

  private loadPagefind(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initPagefind().catch((error: unknown) => {
        this.initPromise = null;
        throw error;
      });
    }
    return this.initPromise;
  }

  private markSearchUnavailable() {
    this.isSearchUnavailable = true;
    this.clearSearchState();
  }

  private openSearch() {
    void this.loadPagefind().catch(() => this.markSearchUnavailable());
    this.emit("open");
  }

  private closeSearch() {
    this.query = "";
    this.clearSearchState();
    this.emit("close");
  }

  private reset() {
    this.query = "";
    this.clearSearchState();
  }

  private clearSearchState() {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.results = [];
    this.totalResults = 0;
    this.selectedIndex = -1;
    this.isSearching = false;
    this.render();
  }

  private handleSearch() {
    if (this.isSearchUnavailable) return;

    const trimmed = this.query.trim();
    const requestId = ++this.searchRequestId;

    if (trimmed.length < 2) {
      this.clearSearchState();
      return;
    }

    if (this.debounceTimer) clearTimeout(this.debounceTimer);

    this.isSearching = true;
    this.render();

    this.debounceTimer = setTimeout(() => {
      void this.executeSearch(trimmed, requestId);
    }, 300);
  }

  private isCurrentRequest(requestId: number): boolean {
    return requestId === this.searchRequestId;
  }

  private applySearchResults(raw: PagefindResultData[]): void {
    this.results = raw
      .map(normalizeResultUrl)
      .filter((result) => isSafeResultUrl(result.url));
    this.selectedIndex = this.results.length > 0 ? 0 : -1;
  }

  private async executeSearch(trimmed: string, requestId: number) {
    if (!this.isCurrentRequest(requestId)) return;

    try {
      const { results, total } = await this.fetchPagefindData(
        trimmed,
        requestId,
      );
      if (!this.isCurrentRequest(requestId)) return;

      this.totalResults = total;
      this.applySearchResults(results);
    } catch {
      if (this.isCurrentRequest(requestId)) {
        this.isSearchUnavailable = true;
      }
    } finally {
      if (this.isCurrentRequest(requestId)) {
        this.isSearching = false;
        this.render();
      }
    }
  }

  private async fetchPagefindData(
    trimmed: string,
    requestId: number,
  ): Promise<{ results: PagefindResultData[]; total: number }> {
    if (!this.pagefind) {
      await this.loadPagefind();
    }
    if (!this.pagefind || requestId !== this.searchRequestId) {
      return { results: [], total: 0 };
    }

    const search = await this.pagefind.search(trimmed);
    const limited = search.results.slice(0, MAX_RESULTS);
    const results = await Promise.all(limited.map((r) => r.data()));
    return { results, total: search.results.length };
  }

  private render() {
    this.el.spinner?.classList.toggle("hidden", !this.isSearching);
    if (this.isSearchUnavailable) {
      this.renderUnavailable();
      return;
    }
    this.renderMatches();
  }

  private renderMatches() {
    const hasResults = this.results.length > 0;
    this.el.input?.setAttribute("aria-expanded", String(hasResults));

    if (hasResults) {
      this.renderResults();
    } else if (this.query.trim().length >= 2) {
      this.renderEmpty();
    } else {
      this.renderHint();
    }
  }

  private setActiveDescendant(index: number | null) {
    const input = this.el.input;
    if (!input) return;
    if (index === null) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    input.setAttribute("aria-activedescendant", `search-result-${index}`);
  }

  private renderResults() {
    this.el.hint?.classList.add("hidden");
    this.el.empty?.classList.add("hidden");
    this.el.list?.classList.remove("hidden");
    this.el.status?.classList.remove("hidden");
    this.setActiveDescendant(this.selectedIndex);
    if (this.el.count) {
      this.el.count.textContent = formatResultCount(
        this.results.length,
        this.totalResults,
      );
    }

    const list = this.el.list;
    if (!list) return;
    list.replaceChildren(
      ...this.results.map((result, index) =>
        this.createResultElement(result, index),
      ),
    );
  }

  private createResultElement(
    result: PagefindResultData,
    index: number,
  ): HTMLAnchorElement {
    const selected = this.selectedIndex === index;
    const link = document.createElement("a");
    link.setAttribute("href", result.url);
    link.id = `search-result-${index}`;
    link.dataset.searchResult = "";
    link.dataset.index = String(index);
    link.setAttribute("role", "option");
    link.setAttribute("aria-selected", String(selected));
    link.className = `group block rounded-lg p-3 transition-colors ${
      selected ? "bg-muted ring-border ring-1" : "hover:bg-muted"
    }`;

    const header = document.createElement("div");
    header.className = "flex items-center justify-between";

    const title = document.createElement("h3");
    title.className = `text-sm font-semibold ${
      selected ? "text-primary" : "group-hover:text-primary"
    }`;
    title.textContent = result.meta.title;

    const chevron = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    );
    chevron.setAttribute(
      "class",
      `text-muted-foreground h-4 w-4 transition-transform ${
        selected ? "translate-x-1" : "group-hover:translate-x-1"
      }`,
    );
    chevron.setAttribute("width", "16");
    chevron.setAttribute("height", "16");
    chevron.setAttribute("viewBox", "0 0 24 24");
    chevron.setAttribute("fill", "none");
    chevron.setAttribute("stroke", "currentColor");
    chevron.setAttribute("stroke-width", "2");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M9 18l6-6-6-6");
    chevron.append(path);

    header.append(title, chevron);

    const excerpt = document.createElement("p");
    excerpt.className = "text-muted-foreground mt-1 line-clamp-2 text-xs";
    appendSanitizedExcerpt(excerpt, result.excerpt);

    link.append(header, excerpt);
    return link;
  }

  private renderEmpty() {
    this.el.hint?.classList.add("hidden");
    this.el.empty?.classList.remove("hidden");
    const empty = this.el.empty;
    if (empty) {
      const message = document.createElement("p");
      message.className = "text-muted-foreground";
      message.textContent = `No results for "${this.query}"`;
      empty.replaceChildren(message);
    }
    this.el.list?.classList.add("hidden");
    this.el.status?.classList.add("hidden");
    this.setActiveDescendant(null);
  }

  private renderUnavailable() {
    this.el.hint?.classList.add("hidden");
    this.el.empty?.classList.add("hidden");
    this.el.list?.classList.add("hidden");
    this.el.status?.classList.add("hidden");
    this.el.unavailable?.classList.remove("hidden");
    this.el.input?.setAttribute("aria-expanded", "false");
    this.setActiveDescendant(null);
  }

  private renderHint() {
    this.el.hint?.classList.remove("hidden");
    this.el.empty?.classList.add("hidden");
    this.el.list?.classList.add("hidden");
    this.el.status?.classList.add("hidden");
    this.setActiveDescendant(null);
  }

  private onKeydown(e: KeyboardEvent) {
    this.handleGlobalToggle(e);

    if (!this.isOpen || this.results.length === 0) return;

    this.handleNavigation(e);
  }

  private isToggleKeyPress(e: KeyboardEvent): boolean {
    const isMetaOrCtrl = e.metaKey || e.ctrlKey;
    return isMetaOrCtrl && e.key === "k";
  }

  private handleGlobalToggle(e: KeyboardEvent) {
    if (!this.isToggleKeyPress(e)) return;

    e.preventDefault();
    if (this.isOpen) {
      this.emit("close");
    } else {
      this.openSearch();
    }
  }

  private handleNavigation(e: KeyboardEvent) {
    const keyActions: Record<string, () => void> = {
      ArrowDown: () => this.navigateSelection(1),
      ArrowUp: () => this.navigateSelection(-1),
      Enter: () => {
        if (this.selectedIndex >= 0) this.navigateToSelectedResult();
      },
    };

    const action = keyActions[e.key];
    if (action) {
      e.preventDefault();
      action();
    }
  }

  private navigateSelection(direction: number) {
    const total = this.results.length;
    this.selectedIndex = (this.selectedIndex + direction + total) % total;
    this.render();
  }

  private navigateToSelectedResult() {
    const link = this.el.list?.querySelector<HTMLAnchorElement>(
      `[data-index="${this.selectedIndex}"]`,
    );
    if (link) {
      void navigate(link.href);
      this.closeSearch();
    }
  }

  private onListMouseover(e: Event) {
    if (!(e.target instanceof Element)) return;
    const item = e.target.closest("[data-search-result]");
    if (!item) return;

    const indexAttr = item.getAttribute("data-index");
    if (!indexAttr) return;

    const idx = parseInt(indexAttr, 10);
    if (idx !== this.selectedIndex) {
      this.selectedIndex = idx;
      this.render();
    }
  }
}

let instance: SearchController | null = null;

export function initSearch(dialogRoot: HTMLElement) {
  if (instance) {
    instance.cleanup();
  }
  instance = new SearchController(dialogRoot);
  instance.init();
}
