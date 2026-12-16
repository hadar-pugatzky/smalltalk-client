import { Capsules } from './capsules.util';
import { countWhile, execAll } from './text-scan.util';
import { personByToken } from './query.engine';
import { TokenContext } from '../types/capsules.types';

function contextAt(text: string, caret: number, trigger: '#' | '@'): TokenContext | null {
  const before = (text || '').slice(0, caret);
  const match = (trigger === '#' ? /(^|\s)#([^\s#]*)$/ : /(^|\s)@([^\s@]*)$/).exec(before);
  if (!match) {
    return null;
  }
  const after = /^[^\s]*/.exec((text || '').slice(caret))![0];
  return { q: match[2] + after, start: before.length - match[2].length - 1, end: caret + after.length };
}
/** token under the caret that starts with # */
export const capsuleContextAt = (text: string, caret: number) => contextAt(text, caret, '#');
/** token under the caret that starts with @ */
export const atContextAt = (text: string, caret: number) => contextAt(text, caret, '@');

/** ranges of confirmed capsule / person tokens — treated as atomic in text inputs */
export function capsuleRanges(text: string): { s: number; e: number }[] {
  return execAll(/(^|\s)([#@][^\s#@]+)/g, text || '')
    .filter((match) => {
      const token = match[2].slice(1);
      return match[2][0] === '#' ? Capsules.byName(token.replace(/_/g, ' ')) : personByToken(token);
    })
    .map((match) => {
      const start = match.index + match[1].length;
      return { s: start, e: start + match[2].length };
    });
}
/** keep caret / selection off the inside of a token; prev = last caret, to know the direction of travel */
export function capsuleSnapSelection(text: string, start: number, end: number, previous: number): [number, number] {
  return capsuleRanges(text).reduce<[number, number]>(
    ([snapStart, snapEnd], range) => {
      if (snapStart === snapEnd) {
        if (snapStart > range.s && snapStart < range.e) {
          const snapped =
            previous <= range.s
              ? range.e
              : previous >= range.e
                ? range.s
                : snapStart - range.s < range.e - snapStart
                  ? range.s
                  : range.e;
          return [snapped, snapped];
        }
        return [snapStart, snapEnd];
      }
      return [
        snapStart > range.s && snapStart < range.e ? range.s : snapStart,
        snapEnd > range.s && snapEnd < range.e ? range.e : snapEnd,
      ];
    },
    [start, end],
  );
}
/** an edit that touches part of a token removes the whole token; typing inside one is ignored */
export function capsuleGuardEdit(previous: string, next: string): { v: string; caret?: number } {
  const ranges = capsuleRanges(previous);
  if (!ranges.length || previous === next) {
    return { v: next };
  }
  const maxLength = Math.min(previous.length, next.length);
  const prefix = countWhile(maxLength, (index) => previous[index] === next[index]);
  const suffix = countWhile(
    maxLength - prefix,
    (index) => previous[previous.length - 1 - index] === next[next.length - 1 - index],
  );
  const inserted = next.slice(prefix, next.length - suffix);
  const editStart = prefix,
    editEnd = previous.length - suffix;
  if (editStart === editEnd) {
    /* typing inside a token is ignored */
    const inside = ranges.find((range) => editStart > range.s && editStart < range.e);
    return inside ? { v: previous, caret: inside.e } : { v: next };
  }
  /* the edited range only grows, so each token is tested against the range as it stands */
  const span = ranges.reduce(
    (current, range) =>
      current.a < range.e && current.b > range.s && (current.a > range.s || current.b < range.e)
        ? { a: Math.min(current.a, range.s), b: Math.max(current.b, range.e), isHit: true }
        : current,
    { a: editStart, b: editEnd, isHit: false },
  );
  if (!span.isHit) {
    return { v: next };
  }
  return { v: previous.slice(0, span.a) + inserted + previous.slice(span.b), caret: span.a + inserted.length };
}

/** split a name around the typed query (for bolding the match) */
export function capsuleMarkParts(query: string, name: string): [string, string, string] | null {
  const needle = (query || '').replace(/_/g, ' ').trim();
  if (!needle) {
    return null;
  }
  const found = name.toLowerCase().indexOf(needle.toLowerCase());
  if (found < 0) {
    return null;
  }
  return [name.slice(0, found), name.slice(found, found + needle.length), name.slice(found + needle.length)];
}
