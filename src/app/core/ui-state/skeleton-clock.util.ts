import { DestroyRef, Signal, effect, inject, signal } from '@angular/core';
import { DONE, MARKS, PEND, SIGS, SK_MS } from '../consts/skeleton-clock.consts';

/**
 * Skeleton timing — one shared "loading phase" clock (prototype: useSkelOwner / useSkelFollow /
 * useLazyLoad / useSearchSkel). Every pending phase schedules a bump of `tick` at its expiry,
 * and the readers below read `tick`, so templates / computeds re-evaluate when a phase ends.
 */
const tick = signal(0);
const bumpAt = (ms: number) => {
  if (ms > 0) {
    setTimeout(() => tick.update((v) => v + 1), ms + 30);
  }
};

function timer(key: string, ms: number): boolean {
  tick();
  const left = (MARKS[key] || 0) + ms - Date.now();
  return left > 0;
}

/** owner: restarts the phase whenever `sig` changes identity (remounting with unchanged data does not replay it) */
export function skelOwner(key: string, sig: any, ms = 700): boolean {
  if (!(key in SIGS) || !Object.is(SIGS[key], sig)) {
    SIGS[key] = sig;
    MARKS[key] = Date.now();
    bumpAt(ms);
  }
  return timer(key, ms);
}
/** follower: reads the phase without starting one */
export const skelFollow = (key: string, ms = 700) => timer(key, ms);
export function lazyLoading(key: string, on = true, min = 350, spread = 900): boolean {
  tick();
  if (DONE[key]) {
    return false;
  }
  if (on && !PEND[key]) {
    PEND[key] = 1;
    const h = [...key].reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) | 0, 0);
    setTimeout(
      () => {
        DONE[key] = 1;
        tick.update((v) => v + 1);
      },
      min + (Math.abs(h) % spread),
    );
  }
  return true;
}

/** search-term loader: every change to a non-empty term shows the skeleton for `ms` after the last keystroke.
 *  Call in an injection context. */
export function searchSkel(term: () => string, ms = SK_MS.q): Signal<boolean> {
  const on = signal(false);
  const sk: { isFirst: boolean; h: any; last: string | null } = { isFirst: true, h: 0, last: null };
  effect(() => {
    const t = (term() || '').trim();
    if (t === sk.last) {
      return;
    }
    sk.last = t;
    clearTimeout(sk.h);
    if (sk.isFirst) {
      sk.isFirst = false;
      if (!t) {
        return;
      }
    }
    if (!t) {
      on.set(false);
      return;
    }
    on.set(true);
    sk.h = setTimeout(() => on.set(false), ms);
  });
  inject(DestroyRef).onDestroy(() => clearTimeout(sk.h));
  return on;
}

export const skW = <T>(i: number, list: T[]): T => list[i % list.length];
