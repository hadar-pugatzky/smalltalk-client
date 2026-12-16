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
  return { query: match[2] + after, start: before.length - match[2].length - 1, end: caret + after.length };
}
/** token under the caret that starts with # */
export const capsuleContextAt = (text: string, caret: number) => contextAt(text, caret, '#');
/** token under the caret that starts with @ */
export const atContextAt = (text: string, caret: number) => contextAt(text, caret, '@');

/** ranges of confirmed capsule / person tokens — treated as atomic in text inputs */
export function capsuleRanges(text: string): { start: number; end: number }[] {
  return execAll(/(^|\s)([#@][^\s#@]+)/g, text || '')
    .filter((match) => {
      const token = match[2].slice(1);
      return match[2][0] === '#' ? Capsules.byName(token.replace(/_/g, ' ')) : personByToken(token);
    })
    .map((match) => {
      const start = match.index + match[1].length;
      return { start, end: start + match[2].length };
    });
}
/** keep caret / selection off the inside of a token; prev = last caret, to know the direction of travel */
export function capsuleSnapSelection(text: string, start: number, end: number, previous: number): [number, number] {
  return capsuleRanges(text).reduce<[number, number]>(
    ([snapStart, snapEnd], range) => {
      if (snapStart === snapEnd) {
        if (snapStart > range.start && snapStart < range.end) {
          const snapped =
            previous <= range.start
              ? range.end
              : previous >= range.end
                ? range.start
                : snapStart - range.start < range.end - snapStart
                  ? range.start
                  : range.end;
          return [snapped, snapped];
        }
        return [snapStart, snapEnd];
      }
      return [
        snapStart > range.start && snapStart < range.end ? range.start : snapStart,
        snapEnd > range.start && snapEnd < range.end ? range.end : snapEnd,
      ];
    },
    [start, end],
  );
}
/** an edit that touches part of a token removes the whole token; typing inside one is ignored */
export function capsuleGuardEdit(previous: string, next: string): { value: string; caret?: number } {
  const ranges = capsuleRanges(previous);
  if (!ranges.length || previous === next) {
    return { value: next };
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
    const inside = ranges.find((range) => editStart > range.start && editStart < range.end);
    return inside ? { value: previous, caret: inside.end } : { value: next };
  }
  /* the edited range only grows, so each token is tested against the range as it stands */
  const span = ranges.reduce<{ start: number; end: number; isHit: boolean }>(
    (current, range) =>
      current.start < range.end && current.end > range.start && (current.start > range.start || current.end < range.end)
        ? { start: Math.min(current.start, range.start), end: Math.max(current.end, range.end), isHit: true }
        : current,
    { start: editStart, end: editEnd, isHit: false },
  );
  if (!span.isHit) {
    return { value: next };
  }
  return { value: previous.slice(0, span.start) + inserted + previous.slice(span.end), caret: span.start + inserted.length };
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
