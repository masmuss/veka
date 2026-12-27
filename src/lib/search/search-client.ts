import { navigate } from "astro:transitions/client";
import { readSelectValue, setSelectValue } from "@/lib/select-control";
import { addRecentSearch, parseRecentSearches } from "./recent-searches";
import {
  formatResultCount,
  isSafeResultUrl,
  normalizeResultUrl,
  type PagefindModule,
  type PagefindResultData,
} from "./search-results";

const MAX_RESULTS = 10;
const RECENT_SEARCHES_KEY = "veka:recent-searches";
const TITLE_META_WEIGHT = 8;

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

function recentSearchTerm(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  const button = target.closest<HTMLButtonElement>("[data-search-recent-item]");
  return button?.dataset.searchRecentItem ?? null;
}

function isTextNode(node: Node): boolean {
  return node.nodeType === Node.TEXT_NODE;
}

function isMarkElement(node: Node): boolean {
  return node instanceof Element && node.tagName === "MARK";
}

function appendTextNode(target: HTMLElement, node: Node) {
  target.append(document.createTextNode(node.textContent ?? ""));
}

function appendMarkElement(target: HTMLElement, node: Node) {
  const mark = document.createElement("mark");
  mark.textContent = node.textContent ?? "";
  target.append(mark);
}

function appendSanitizedChildren(target: HTMLElement, node: Node) {
  for (const child of Array.from(node.childNodes)) {
    appendSanitizedNode(target, child);
  }
}

function appendSanitizedNode(target: HTMLElement, node: Node): void {
  if (isTextNode(node)) {
    appendTextNode(target, node);
    return;
  }
  if (isMarkElement(node)) {
    appendMarkElement(target, node);
    return;
  }
  appendSanitizedChildren(target, node);
}

function setHidden(element: Element | null, hidden: boolean) {
  element?.classList.toggle("hidden", hidden);
}

function setInputExpanded(input: HTMLInputElement | null, expanded: boolean) {
  input?.setAttribute("aria-expanded", String(expanded));
}

function isRecord(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function readDialogOpen(event: Event): boolean | undefined {
  if (!(event instanceof CustomEvent)) return undefined;
  if (!isRecord(event.detail)) return undefined;
  return readBooleanProperty(event.detail, "open");
}

function buildPagefindFilters(
  category: string,
  tag: string,
): Record<string, string> {
  const filters: Record<string, string> = {};
  if (category) filters.category = category;
  if (tag) filters.tag = tag;
  return filters;
}

function findResultItem(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  return target.closest("[data-search-result]");
}

function resultIndexFromEvent(event: Event): number | null {
  const item = findResultItem(event.target);
  const raw = item?.getAttribute("data-index");
  if (!raw) return null;
  return parseInt(raw, 10);
}

class SearchController {
  private dialogRoot: HTMLElement;
  private isOpen = false;
  private query = "";
  private category = "";
  private tag = "";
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
    recent: HTMLDivElement | null;
    recentList: HTMLDivElement | null;
    recentClear: HTMLButtonElement | null;
    filterCategory: HTMLElement | null;
    filterTag: HTMLElement | null;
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
        recent: null,
        recentList: null,
        recentClear: null,
        filterCategory: null,
        filterTag: null,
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
      recent: content.querySelector<HTMLDivElement>("[data-search-recent]"),
      recentList: content.querySelector<HTMLDivElement>(
        "[data-search-recent-list]",
      ),
      recentClear: content.querySelector<HTMLButtonElement>(
        "[data-search-recent-clear]",
      ),
      filterCategory: content.querySelector<HTMLElement>(
        "[data-search-filter-category]",
      ),
      filterTag: content.querySelector<HTMLElement>("[data-search-filter-tag]"),
      spinner: content.querySelector<HTMLDivElement>("[data-search-spinner]"),
      escBtn: content.querySelector<HTMLButtonElement>("[data-search-esc]"),
    };
  }

  private setupEventListeners() {
    document.addEventListener("keydown", this.onKeydownBound);
    this.setupDialogEvents();
    this.setupListEvents();
    this.setupInputEvents();
    this.setupFilterEvents();
    this.setupRecentEvents();
  }

  private setupDialogEvents() {
    this.dialogRoot.addEventListener("dialog:change", (event) => {
      this.handleDialogChange(event);
    });
  }

  private handleDialogChange(event: Event) {
    const isOpen = readDialogOpen(event);
    if (isOpen === undefined) return;
    this.isOpen = isOpen;
    if (isOpen) {
      this.showDialog();
      return;
    }
    this.reset();
  }

  private showDialog() {
    this.render();
    requestAnimationFrame(() => this.el.input?.focus());
  }

  private setupListEvents() {
    this.el.escBtn?.addEventListener("click", () => this.emit("close"));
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

  private setupInputEvents() {
    this.el.input?.addEventListener("input", (e) => {
      if (!(e.currentTarget instanceof HTMLInputElement)) return;
      this.query = e.currentTarget.value;
      this.handleSearch();
    });
  }

  private setupFilterEvents() {
    this.el.filterCategory?.addEventListener("select:change", () => {
      this.category = readSelectValue(this.el.filterCategory);
      this.handleSearch();
    });
    this.el.filterTag?.addEventListener("select:change", () => {
      this.tag = readSelectValue(this.el.filterTag);
      this.handleSearch();
    });
  }

  private runRecentSearch(term: string) {
    this.query = term;
    if (this.el.input) this.el.input.value = term;
    this.el.input?.focus();
    this.handleSearch();
  }

  private setupRecentEvents() {
    this.el.recentList?.addEventListener("click", (event) => {
      const term = recentSearchTerm(event.target);
      if (term) this.runRecentSearch(term);
    });
    this.el.recentClear?.addEventListener("click", () => {
      this.writeRecentSearches([]);
      this.renderRecentSearches();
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
    if (this.pagefind.options) {
      await this.pagefind.options({
        ranking: { metaWeights: { title: TITLE_META_WEIGHT } },
      });
    }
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
    this.reset();
    this.emit("close");
  }

  private reset() {
    this.query = "";
    this.category = "";
    this.tag = "";
    if (this.el.input) this.el.input.value = "";
    setSelectValue(this.el.filterCategory, "");
    setSelectValue(this.el.filterTag, "");
    this.clearSearchState();
  }

  private readRecentSearches(): string[] {
    try {
      return parseRecentSearches(
        window.localStorage.getItem(RECENT_SEARCHES_KEY),
      );
    } catch {
      return [];
    }
  }

  private writeRecentSearches(searches: string[]) {
    try {
      window.localStorage.setItem(
        RECENT_SEARCHES_KEY,
        JSON.stringify(searches),
      );
    } catch {
      /* Storage can be unavailable in private browsing; recents are optional. */
    }
  }

  private rememberSearch(trimmed: string) {
    this.writeRecentSearches(
      addRecentSearch(this.readRecentSearches(), trimmed),
    );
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

  private async runSearch(trimmed: string, requestId: number) {
    const { results, total } = await this.fetchPagefindData(trimmed, requestId);
    if (!this.isCurrentRequest(requestId)) return;

    this.totalResults = total;
    this.applySearchResults(results);
    this.rememberSearch(trimmed);
  }

  private markRequestUnavailable(requestId: number) {
    if (this.isCurrentRequest(requestId)) {
      this.isSearchUnavailable = true;
    }
  }

  private finishSearch(requestId: number) {
    if (!this.isCurrentRequest(requestId)) return;
    this.isSearching = false;
    this.render();
  }

  private async executeSearch(trimmed: string, requestId: number) {
    if (!this.isCurrentRequest(requestId)) return;

    try {
      await this.runSearch(trimmed, requestId);
    } catch {
      this.markRequestUnavailable(requestId);
    } finally {
      this.finishSearch(requestId);
    }
  }

  private async queryPagefind(pagefind: PagefindModule, trimmed: string) {
    const filters = buildPagefindFilters(this.category, this.tag);
    const search = await pagefind.search(trimmed, { filters });
    const limited = search.results.slice(0, MAX_RESULTS);
    const results = await Promise.all(limited.map((result) => result.data()));
    return { results, total: search.results.length };
  }

  private async fetchPagefindData(
    trimmed: string,
    requestId: number,
  ): Promise<{ results: PagefindResultData[]; total: number }> {
    if (!this.pagefind) {
      await this.loadPagefind();
    }
    const pagefind = this.pagefind;
    if (!pagefind || requestId !== this.searchRequestId) {
      return { results: [], total: 0 };
    }
    return this.queryPagefind(pagefind, trimmed);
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
    setInputExpanded(this.el.input, hasResults);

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

  private updateResultsCount() {
    const count = this.el.count;
    if (!count) return;
    count.textContent = formatResultCount(
      this.results.length,
      this.totalResults,
    );
  }

  private renderResultList() {
    const list = this.el.list;
    if (!list) return;
    list.replaceChildren(
      ...this.results.map((result, index) =>
        this.createResultElement(result, index),
      ),
    );
  }

  private renderResults() {
    setHidden(this.el.hint, true);
    setHidden(this.el.empty, true);
    setHidden(this.el.list, false);
    setHidden(this.el.status, false);
    this.hideRecentSearches();
    this.setActiveDescendant(this.selectedIndex);
    this.updateResultsCount();
    this.renderResultList();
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

  private updateEmptyMessage() {
    const empty = this.el.empty;
    if (!empty) return;
    const message = document.createElement("p");
    message.className = "text-muted-foreground";
    message.textContent = `No results for "${this.query}"`;
    empty.replaceChildren(message);
  }

  private renderEmpty() {
    setHidden(this.el.hint, true);
    setHidden(this.el.empty, false);
    this.updateEmptyMessage();
    setHidden(this.el.list, true);
    setHidden(this.el.status, true);
    this.hideRecentSearches();
    this.setActiveDescendant(null);
  }

  private renderUnavailable() {
    setHidden(this.el.hint, true);
    setHidden(this.el.empty, true);
    setHidden(this.el.list, true);
    setHidden(this.el.status, true);
    setHidden(this.el.unavailable, false);
    setInputExpanded(this.el.input, false);
    this.hideRecentSearches();
    this.setActiveDescendant(null);
  }

  private renderHint() {
    setHidden(this.el.hint, false);
    setHidden(this.el.empty, true);
    setHidden(this.el.list, true);
    setHidden(this.el.status, true);
    this.setActiveDescendant(null);
    this.renderRecentSearches();
  }

  private hideRecentSearches() {
    setHidden(this.el.recent, true);
  }

  private renderRecentSearches() {
    const container = this.el.recent;
    const list = this.el.recentList;
    if (!container || !list) return;

    const searches = this.readRecentSearches();
    if (searches.length === 0) {
      list.replaceChildren();
      container.classList.add("hidden");
      return;
    }

    list.replaceChildren(
      ...searches.map((term) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.searchRecentItem = term;
        button.className =
          "inline-flex min-h-6 items-center rounded-sm border border-border/70 bg-background/60 px-2 font-mono text-meta text-muted-foreground transition-colors hover:border-accent/50 hover:text-foreground";
        button.textContent = term;
        return button;
      }),
    );
    container.classList.remove("hidden");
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

  private onListMouseover(event: Event) {
    const index = resultIndexFromEvent(event);
    if (index === null || index === this.selectedIndex) return;
    this.selectedIndex = index;
    this.render();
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
