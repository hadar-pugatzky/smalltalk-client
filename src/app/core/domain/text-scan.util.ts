/** Start index of every non-overlapping occurrence of `needle` in `hay`, left to right (like an indexOf loop). */
export function indexesOf(hay: string, needle: string): number[] {
  if (!needle) {
    return [];
  }
  const parts = hay.split(needle);
  return parts.slice(0, -1).reduce<number[]>((acc, part, i) => {
    const start = i === 0 ? 0 : acc[i - 1] + needle.length;
    acc.push(start + part.length);
    return acc;
  }, []);
}

/** First index at or after `from` whose character matches `stop` (a one-character pattern), or `text.length`. */
export function scanTo(text: string, from: number, stop: RegExp): number {
  const i = text.slice(from).search(stop);
  return i === -1 ? text.length : from + i;
}

/** How many of the indexes 0, 1, 2 … n-1 pass `pred` before the first one that fails. */
export function countWhile(n: number, pred: (i: number) => boolean): number {
  const i = Array.from({ length: Math.max(0, n) }, (_, k) => k).findIndex((k) => !pred(k));
  return i === -1 ? Math.max(0, n) : i;
}

/** Every match of a global regex, as `exec` would return them one by one. */
export function execAll(re: RegExp, text: string): RegExpExecArray[] {
  return [
    ...text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')),
  ] as RegExpExecArray[];
}
