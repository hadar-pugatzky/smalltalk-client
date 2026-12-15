/** The integers from `start` up to (not including) `end`; `range(n)` is 0 … n-1. Stands in for a counting `for` loop. */
export function range(start: number, end?: number): number[] {
  const [from, to] = end === undefined ? [0, start] : [start, end];
  return Array.from({ length: Math.max(0, Math.ceil(to - from)) }, (_, k) => from + k);
}

/** Index of the item with the lowest score (the first one on a tie), or -1 for an empty list. */
export function argMin<T>(items: readonly T[], score: (item: T, i: number) => number): number {
  return items.reduce<{ i: number; s: number }>(
    (best, item, i) => {
      const s = score(item, i);
      return s < best.s ? { i, s } : best;
    },
    { i: -1, s: Infinity },
  ).i;
}
