import { navigate } from "astro:transitions/client";

interface PagefindResultData {
  url: string;
  excerpt: string;
  meta: {
    title: string;
    [key: string]: string;
  };
}

interface PagefindSearchResult {
  data: () => Promise<PagefindResultData>;
}

interface PagefindModule {
  init: () => Promise<void>;
  search: (query: string) => Promise<{ results: PagefindSearchResult[] }>;
}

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

function normalizeResultUrl(r: PagefindResultData): PagefindResultData {
  const cleaned = r.url
    .replace(/^\/dist\//, "/")
    .replace(/\/index\.html$/, "/")
    .replace(/\.html$/, "/");

  return {
    ...r,
    url: cleaned.endsWith("/") ? cleaned : `${cleaned}/`,
  };
}

class SearchController {
  private dialogRoot: HTMLElement;
  private isOpen = false;
  private query = "";
  private results: PagefindResultData[] = [];
  private isSearching = false;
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

  private loadPagefind(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      const pagefindPath = `${import.meta.env.BASE_URL}pagefind/pagefind.js`;
      const loaded: unknown = await import(/* @vite-ignore */ pagefindPath);
      if (!isPagefindModule(loaded)) {
        throw new Error("Pagefind module is missing init/search functions");
      }
      this.pagefind = loaded;
      await this.pagefind.init();
    })();
    return this.initPromise;
  }

  private openSearch() {
    void this.loadPagefind().catch((error) => {
      console.error("Failed to load search", error);
    });
    this.emit("open");
  }

  private closeSearch() {
    this.query = "";
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.results = [];
    this.selectedIndex = -1;
    this.isSearching = false;
    this.render();
    this.emit("close");
  }

  private reset() {
    this.query = "";
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.results = [];
    this.selectedIndex = -1;
    this.isSearching = false;
    this.render();
  }

  private handleSearch() {
    const trimmed = this.query.trim();
    const requestId = ++this.searchRequestId;

    if (trimmed.length < 2) {
      if (this.debounceTimer) clearTimeout(this.debounceTimer);
      this.results = [];
      this.selectedIndex = -1;
      this.isSearching = false;
      this.render();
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
    this.results = raw.map(normalizeResultUrl);
    this.selectedIndex = this.results.length > 0 ? 0 : -1;
  }

  private async executeSearch(trimmed: string, requestId: number) {
    if (!this.isCurrentRequest(requestId)) return;

    try {
      const raw = await this.fetchPagefindData(trimmed, requestId);
      if (!this.isCurrentRequest(requestId)) return;

      this.applySearchResults(raw);
    } catch (e) {
      if (this.isCurrentRequest(requestId)) {
        console.error("Search failed", e);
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
  ): Promise<PagefindResultData[]> {
    if (!this.pagefind) {
      await this.loadPagefind();
    }
    if (!this.pagefind || requestId !== this.searchRequestId) {
      return [];
    }

    const search = await this.pagefind.search(trimmed);
    const limited = search.results.slice(0, 10);
    return Promise.all(limited.map((r) => r.data()));
  }

  private render() {
    this.el.spinner?.classList.toggle("hidden", !this.isSearching);
    const hasResults = this.results.length > 0;
    this.el.input?.setAttribute("aria-expanded", String(hasResults));

    if (hasResults) {
      this.renderResults();
      this.el.input?.setAttribute(
        "aria-activedescendant",
        `search-result-${this.selectedIndex}`,
      );
    } else if (this.query.trim().length >= 2) {
      this.renderEmpty();
      this.el.input?.removeAttribute("aria-activedescendant");
    } else {
      this.renderHint();
      this.el.input?.removeAttribute("aria-activedescendant");
    }
  }

  private renderResults() {
    this.el.hint?.classList.add("hidden");
    this.el.empty?.classList.add("hidden");
    this.el.list?.classList.remove("hidden");
    this.el.status?.classList.remove("hidden");
    if (this.el.count) {
      this.el.count.textContent = `${this.results.length} results found`;
    }

    this.el.list!.innerHTML = this.results
      .map(
        (r, i) => `
      <a href="${r.url}"
         id="search-result-${i}"
         data-search-result
         data-index="${i}"
         class="group block rounded-lg p-3 transition-colors ${
           this.selectedIndex === i
             ? "bg-muted ring-border ring-1"
             : "hover:bg-muted"
         }"
         role="option"
         aria-selected="${this.selectedIndex === i}"
      >
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold ${
            this.selectedIndex === i
              ? "text-primary"
              : "group-hover:text-primary"
          }">${this.esc(r.meta.title)}</h3>
          <svg class="text-muted-foreground h-4 w-4 transition-transform ${
            this.selectedIndex === i
              ? "translate-x-1"
              : "group-hover:translate-x-1"
          }" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
        </div>
        <p class="text-muted-foreground mt-1 line-clamp-2 text-xs">${this.sanitize(r.excerpt)}</p>
      </a>
    `,
      )
      .join("");
  }

  private renderEmpty() {
    this.el.hint?.classList.add("hidden");
    this.el.empty?.classList.remove("hidden");
    this.el.empty!.innerHTML = `<p class="text-muted-foreground">No results for "${this.esc(this.query)}"</p>`;
    this.el.list?.classList.add("hidden");
    this.el.status?.classList.add("hidden");
  }

  private renderHint() {
    this.el.hint?.classList.remove("hidden");
    this.el.empty?.classList.add("hidden");
    this.el.list?.classList.add("hidden");
    this.el.status?.classList.add("hidden");
  }

  private sanitize(excerpt: string): string {
    const tpl = document.createElement("template");
    tpl.innerHTML = excerpt;
    const elements = tpl.content.querySelectorAll("*");
    elements.forEach((el) => this.sanitizeElement(el));
    return tpl.innerHTML;
  }

  private sanitizeElement(el: Element) {
    if (el.tagName !== "MARK") {
      el.replaceWith(document.createTextNode(el.textContent ?? ""));
      return;
    }

    while (el.attributes.length > 0) {
      el.removeAttribute(el.attributes[0].name);
    }
  }

  private esc(str: string): string {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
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
