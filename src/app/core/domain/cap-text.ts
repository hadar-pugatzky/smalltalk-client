import { Caps } from './capsules';
import { stPersonByTok } from './query-engine';

/* text-input helpers for #capsule and @person tokens (prototype capsule UI) */

export interface TokCtx { q: string; start: number; end: number; }

function ctxAt(text: string, caret: number, ch: '#' | '@'): TokCtx | null {
  const before = (text || '').slice(0, caret);
  const m = (ch === '#' ? /(^|\s)#([^\s#]*)$/ : /(^|\s)@([^\s@]*)$/).exec(before);
  if (!m) return null;
  const after = /^[^\s]*/.exec((text || '').slice(caret))![0];
  return { q: m[2] + after, start: before.length - m[2].length - 1, end: caret + after.length };
}
/** token under the caret that starts with # */
export const capCtxAt = (text: string, caret: number) => ctxAt(text, caret, '#');
/** token under the caret that starts with @ */
export const atCtxAt = (text: string, caret: number) => ctxAt(text, caret, '@');

/** ranges of confirmed capsule / person tokens — treated as atomic in text inputs */
export function capRanges(text: string): { s: number; e: number }[] {
  const out: { s: number; e: number }[] = [], re = /(^|\s)([#@][^\s#@]+)/g; let m: RegExpExecArray | null;
  while ((m = re.exec(text || ''))) {
    const s = m.index + m[1].length, e = s + m[2].length, t = m[2].slice(1);
    if (m[2][0] === '#' ? Caps.byName(t.replace(/_/g, ' ')) : stPersonByTok(t)) out.push({ s, e });
  }
  return out;
}
/** keep caret / selection off the inside of a token; prev = last caret, to know the direction of travel */
export function capSnapSel(text: string, a: number, b: number, prev: number): [number, number] {
  for (const r of capRanges(text)) {
    if (a === b) {
      if (a > r.s && a < r.e) { const p = prev <= r.s ? r.e : prev >= r.e ? r.s : (a - r.s < r.e - a ? r.s : r.e); a = b = p; }
    } else {
      if (a > r.s && a < r.e) a = r.s;
      if (b > r.s && b < r.e) b = r.e;
    }
  }
  return [a, b];
}
/** an edit that touches part of a token removes the whole token; typing inside one is ignored */
export function capGuardEdit(prev: string, next: string): { v: string; caret?: number } {
  const rs = capRanges(prev); if (!rs.length || prev === next) return { v: next };
  let p = 0; const mx = Math.min(prev.length, next.length);
  while (p < mx && prev[p] === next[p]) p++;
  let sf = 0; while (sf < mx - p && prev[prev.length - 1 - sf] === next[next.length - 1 - sf]) sf++;
  let a = p, b = prev.length - sf; const ins = next.slice(p, next.length - sf);
  let hit = false;
  for (const r of rs) {
    if (a === b ? (a > r.s && a < r.e) : (a < r.e && b > r.s && (a > r.s || b < r.e))) {
      if (a === b) return { v: prev, caret: r.e };
      hit = true; a = Math.min(a, r.s); b = Math.max(b, r.e);
    }
  }
  if (!hit) return { v: next };
  return { v: prev.slice(0, a) + ins + prev.slice(b), caret: a + ins.length };
}

/** split a name around the typed query (for bolding the match) */
export function capMarkParts(q: string, name: string): [string, string, string] | null {
  const s = (q || '').replace(/_/g, ' ').trim();
  if (!s) return null;
  const i = name.toLowerCase().indexOf(s.toLowerCase());
  if (i < 0) return null;
  return [name.slice(0, i), name.slice(i, i + s.length), name.slice(i + s.length)];
}
