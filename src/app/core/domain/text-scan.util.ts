/** Start index of every non-overlapping occurrence of `needle` in `hay`, left to right (like an indexOf loop). */
export function indexesOf(haystack: string, needle: string): number[] {
  if (!needle) {
    return [];
  }
  const parts = haystack.split(needle);
  return parts.slice(0, -1).reduce<number[]>((offsets, part, index) => {
    const start = index === 0 ? 0 : offsets[index - 1] + needle.length;
    offsets.push(start + part.length);
    return offsets;
  }, []);
}

/** First index at or after `from` whose character matches `stop` (a one-character pattern), or `text.length`. */
export function scanTo(text: string, from: number, stop: RegExp): number {
  const found = text.slice(from).search(stop);
  return found === -1 ? text.length : from + found;
}

/** How many of the indexes 0, 1, 2 … n-1 pass `pred` before the first one that fails. */
export function countWhile(limit: number, predicate: (index: number) => boolean): number {
  const firstFail = Array.from({ length: Math.max(0, limit) }, (_, index) => index).findIndex(
    (index) => !predicate(index),
  );
  return firstFail === -1 ? Math.max(0, limit) : firstFail;
}

/** Every match of a global regex, as `exec` would return them one by one. */
export function execAll(pattern: RegExp, text: string): RegExpExecArray[] {
  return [
    ...text.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g')),
  ] as RegExpExecArray[];
}
