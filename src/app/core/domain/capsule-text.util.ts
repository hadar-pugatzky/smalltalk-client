import { Caps } from './capsules.util';
import { countWhile, execAll } from './text-scan.util';
import { stPersonByTok } from './query.engine';
import { TokCtx } from '../types/capsules.types';

function ctxAt(text: string, caret: number, ch: '#' | '@'): TokCtx | null {
  const before = (text || '').slice(0, caret);
  const m = (ch === '#' ? /(^|\s)#([^\s#]*)$/ : /(^|\s)@([^\s@]*)$/).exec(before);
  if (!m) {
    return null;
  }
  const after = /^[^\s]*/.exec((text || '').slice(caret))![0];
  return { q: m[2] + after, start: before.length - m[2].length - 1, end: caret + after.length };
}
/** token under the caret that starts with # */
export const capCtxAt = (text: string, caret: number) => ctxAt(text, caret, '#');
/** token under the caret that starts with @ */
export const atCtxAt = (text: string, caret: number) => ctxAt(text, caret, '@');

/** ranges of confirmed capsule / person tokens — treated as atomic in text inputs */
export function capRanges(text: string): { s: number; e: number }[] {
  return execAll(/(^|\s)([#@][^\s#@]+)/g, text || '')
    .filter((m) => {
      const t = m[2].slice(1);
      return m[2][0] === '#' ? Caps.byName(t.replace(/_/g, ' ')) : stPersonByTok(t);
    })
    .map((m) => {
      const s = m.index + m[1].length;
      return { s, e: s + m[2].length };
    });
}
/** keep caret / selection off the inside of a token; prev = last caret, to know the direction of travel */
export function capSnapSel(text: string, a: number, b: number, prev: number): [number, number] {
  return capRanges(text).reduce<[number, number]>(
    ([x, y], r) => {
      if (x === y) {
        if (x > r.s && x < r.e) {
          const p = prev <= r.s ? r.e : prev >= r.e ? r.s : x - r.s < r.e - x ? r.s : r.e;
          return [p, p];
        }
        return [x, y];
      }
      return [x > r.s && x < r.e ? r.s : x, y > r.s && y < r.e ? r.e : y];
    },
    [a, b],
  );
}
/** an edit that touches part of a token removes the whole token; typing inside one is ignored */
export function capGuardEdit(prev: string, next: string): { v: string; caret?: number } {
  const rs = capRanges(prev);
  if (!rs.length || prev === next) {
    return { v: next };
  }
  const mx = Math.min(prev.length, next.length);
  const p = countWhile(mx, (i) => prev[i] === next[i]);
  const sf = countWhile(mx - p, (i) => prev[prev.length - 1 - i] === next[next.length - 1 - i]);
  const ins = next.slice(p, next.length - sf);
  const a0 = p,
    b0 = prev.length - sf;
  if (a0 === b0) {
    /* typing inside a token is ignored */
    const inside = rs.find((r) => a0 > r.s && a0 < r.e);
    return inside ? { v: prev, caret: inside.e } : { v: next };
  }
  /* the edited range only grows, so each token is tested against the range as it stands */
  const span = rs.reduce(
    (cur, r) =>
      cur.a < r.e && cur.b > r.s && (cur.a > r.s || cur.b < r.e)
        ? { a: Math.min(cur.a, r.s), b: Math.max(cur.b, r.e), isHit: true }
        : cur,
    { a: a0, b: b0, isHit: false },
  );
  if (!span.isHit) {
    return { v: next };
  }
  return { v: prev.slice(0, span.a) + ins + prev.slice(span.b), caret: span.a + ins.length };
}

/** split a name around the typed query (for bolding the match) */
export function capMarkParts(q: string, name: string): [string, string, string] | null {
  const s = (q || '').replace(/_/g, ' ').trim();
  if (!s) {
    return null;
  }
  const i = name.toLowerCase().indexOf(s.toLowerCase());
  if (i < 0) {
    return null;
  }
  return [name.slice(0, i), name.slice(i, i + s.length), name.slice(i + s.length)];
}
