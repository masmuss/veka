import { readSelectValue, setSelectValue } from "@/lib/select-control";

const GROWTH_RANK: Record<string, number> = {
  seedling: 0,
  budding: 1,
  evergreen: 2,
};

interface AllNotesDom {
  controls: HTMLElement;
  list: HTMLElement;
  count: HTMLElement | null;
  empty: HTMLElement | null;
  reset: HTMLButtonElement | null;
  category: HTMLElement;
  tag: HTMLElement;
  sort: HTMLElement;
  notes: HTMLElement[];
  tagSets: Map<HTMLElement, Set<string>>;
}

interface NotesSelection {
  category: string;
  tag: string;
  mode: string;
}

function requiredElement(root: ParentNode, selector: string): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element)
    throw new Error(`Missing required all-notes element: ${selector}`);
  return element;
}

function noteCountLabel(visible: number, total: number): string {
  if (visible === total) return `${total} ${total === 1 ? "note" : "notes"}`;
  return `${visible} of ${total} notes`;
}

function parseTags(raw: string | undefined): Set<string> {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((tag): tag is string => typeof tag === "string"),
    );
  } catch {
    return new Set();
  }
}

function titleOf(note: HTMLElement): string {
  return note.dataset.sortTitle ?? "";
}

function compareTitle(a: HTMLElement, b: HTMLElement): number {
  return titleOf(a).localeCompare(titleOf(b));
}

function compareUpdated(a: HTMLElement, b: HTMLElement): number {
  const diff =
    Number(b.dataset.updated ?? "0") - Number(a.dataset.updated ?? "0");
  if (diff !== 0) return diff;
  return compareTitle(a, b);
}

function growthRank(note: HTMLElement): number {
  return GROWTH_RANK[note.dataset.growth ?? ""] ?? 0;
}

function compareGrowth(a: HTMLElement, b: HTMLElement): number {
  const diff = growthRank(a) - growthRank(b);
  if (diff !== 0) return diff;
  return compareTitle(a, b);
}

function sortedNotes(notes: HTMLElement[], mode: string): HTMLElement[] {
  const sorted = [...notes];
  if (mode === "updated") sorted.sort(compareUpdated);
  else if (mode === "growth") sorted.sort(compareGrowth);
  else sorted.sort(compareTitle);
  return sorted;
}

function matchesCategory(note: HTMLElement, category: string): boolean {
  if (!category) return true;
  return note.dataset.category === category;
}

function matchesTag(
  note: HTMLElement,
  tag: string,
  tagSets: Map<HTMLElement, Set<string>>,
): boolean {
  if (!tag) return true;
  return Boolean(tagSets.get(note)?.has(tag));
}

function noteIsVisible(
  note: HTMLElement,
  selection: NotesSelection,
  tagSets: Map<HTMLElement, Set<string>>,
): boolean {
  if (!matchesCategory(note, selection.category)) return false;
  return matchesTag(note, selection.tag, tagSets);
}

function collectAllNotesDom(root: HTMLElement): AllNotesDom {
  const list = requiredElement(root, "[data-all-list]");
  const notes = Array.from(
    list.querySelectorAll<HTMLElement>("[data-all-note]"),
  );

  return {
    controls: requiredElement(root, "[data-all-controls]"),
    list,
    count: root.querySelector<HTMLElement>("[data-all-count]"),
    empty: root.querySelector<HTMLElement>("[data-all-empty]"),
    reset: root.querySelector<HTMLButtonElement>("[data-all-reset]"),
    category: requiredElement(root, "[data-all-category]"),
    tag: requiredElement(root, "[data-all-tag]"),
    sort: requiredElement(root, "[data-all-sort]"),
    notes,
    tagSets: new Map(notes.map((note) => [note, parseTags(note.dataset.tags)])),
  };
}

function readSelection(dom: AllNotesDom): NotesSelection {
  return {
    category: readSelectValue(dom.category),
    tag: readSelectValue(dom.tag),
    mode: readSelectValue(dom.sort) || "title",
  };
}

function updateVisibility(dom: AllNotesDom, selection: NotesSelection): number {
  let visibleCount = 0;
  for (const note of dom.notes) {
    const visible = noteIsVisible(note, selection, dom.tagSets);
    note.classList.toggle("hidden", !visible);
    if (visible) visibleCount += 1;
  }
  return visibleCount;
}

function updateSummary(dom: AllNotesDom, visibleCount: number) {
  dom.list.classList.toggle("hidden", visibleCount === 0);
  dom.empty?.classList.toggle("hidden", visibleCount > 0);
  if (dom.count) {
    dom.count.textContent = noteCountLabel(visibleCount, dom.notes.length);
  }
}

function applyAllNotes(dom: AllNotesDom) {
  const selection = readSelection(dom);
  const visibleCount = updateVisibility(dom, selection);
  dom.list.append(...sortedNotes(dom.notes, selection.mode));
  updateSummary(dom, visibleCount);
}

function resetAllNotes(dom: AllNotesDom) {
  setSelectValue(dom.category, "");
  setSelectValue(dom.tag, "");
  setSelectValue(dom.sort, "title");
  applyAllNotes(dom);
}

function bindAllNotes(dom: AllNotesDom) {
  const apply = () => applyAllNotes(dom);
  dom.controls.classList.remove("hidden");
  dom.controls.classList.add("flex");
  dom.category.addEventListener("select:change", apply);
  dom.tag.addEventListener("select:change", apply);
  dom.sort.addEventListener("select:change", apply);
  dom.reset?.addEventListener("click", () => resetAllNotes(dom));
  apply();
}

export function initAllNotesIndex(root: HTMLElement) {
  if (root.dataset.allInitialized === "true") return;
  root.dataset.allInitialized = "true";
  bindAllNotes(collectAllNotesDom(root));
}
