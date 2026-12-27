export function compareManualOrder(
  a: number | undefined,
  b: number | undefined,
): number | null {
  const aOrdered = a !== undefined;
  const bOrdered = b !== undefined;

  if (aOrdered && bOrdered) {
    if (a === b) return null;
    return a - b;
  }
  if (aOrdered) return -1;
  if (bOrdered) return 1;
  return null;
}
