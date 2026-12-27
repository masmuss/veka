import { NOTE_SLUG_PATTERN } from "./slug";

export const NAV_ORDER_FILE = "_nav.json";

export type WikiCategoryOrder = ReadonlyMap<string, number>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseNavOrder(value: unknown): Map<string, number> {
  if (!isPlainObject(value)) {
    throw new Error(
      `${NAV_ORDER_FILE}: expected an object mapping category paths to integer orders`,
    );
  }

  const order = new Map<string, number>();

  for (const [categoryPath, rawOrder] of Object.entries(value)) {
    if (
      !NOTE_SLUG_PATTERN.test(categoryPath) ||
      categoryPath !== categoryPath.trim().toLowerCase()
    ) {
      throw new Error(
        `${NAV_ORDER_FILE}: invalid category path "${categoryPath}" (use lowercase slash-separated segments)`,
      );
    }

    if (typeof rawOrder !== "number" || !Number.isInteger(rawOrder)) {
      throw new Error(
        `${NAV_ORDER_FILE}: order for "${categoryPath}" must be an integer`,
      );
    }

    order.set(categoryPath, rawOrder);
  }

  return order;
}

export function collectCategoryPaths(
  entries: readonly { id: string }[],
): Set<string> {
  const paths = new Set<string>();

  for (const entry of entries) {
    const segments = entry.id.split("/");
    for (let index = 0; index < segments.length - 1; index += 1) {
      paths.add(segments.slice(0, index + 1).join("/"));
    }
  }

  return paths;
}

export function findUnknownCategoryPaths(
  order: WikiCategoryOrder,
  knownPaths: ReadonlySet<string>,
): string[] {
  return [...order.keys()]
    .filter((categoryPath) => !knownPaths.has(categoryPath))
    .toSorted();
}

export function assertKnownCategoryPaths(
  order: WikiCategoryOrder,
  knownPaths: ReadonlySet<string>,
): void {
  const unknownPaths = findUnknownCategoryPaths(order, knownPaths);
  if (unknownPaths.length > 0) {
    throw new Error(
      `${NAV_ORDER_FILE}: unknown category path(s): ${unknownPaths.join(", ")}`,
    );
  }
}
