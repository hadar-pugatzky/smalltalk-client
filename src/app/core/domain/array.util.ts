/** The integers from `start` up to (not including) `end`; `range(n)` is 0 … n-1. Stands in for a counting `for` loop. */
export function range(start: number, end?: number): number[] {
  const [from, to] = end === undefined ? [0, start] : [start, end];
  return Array.from({ length: Math.max(0, Math.ceil(to - from)) }, (_, offset) => from + offset);
}

/** Index of the item with the lowest score (the first one on a tie), or -1 for an empty list. */
export function argMin<T>(items: readonly T[], score: (item: T, index: number) => number): number {
  return items.reduce<{ i: number; s: number }>(
    (best, item, index) => {
      const itemScore = score(item, index);
      return itemScore < best.s ? { i: index, s: itemScore } : best;
    },
    { i: -1, s: Infinity },
  ).i;
}
