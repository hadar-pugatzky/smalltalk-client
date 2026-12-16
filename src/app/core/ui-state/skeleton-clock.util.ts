import { DestroyRef, Signal, effect, inject, signal } from '@angular/core';
import { DONE, MARKS, PENDING, SIGNALS, SKELETON_MILLISECONDS } from '../consts/skeleton-clock.consts';

/**
 * Skeleton timing — one shared "loading phase" clock (prototype: useSkelOwner / useSkelFollow /
 * useLazyLoad / useSearchSkel). Every pending phase schedules a bump of `tick` at its expiry,
 * and the readers below read `tick`, so templates / computeds re-evaluate when a phase ends.
 */
const tick = signal(0);
const bumpAt = (delay: number) => {
  if (delay > 0) {
    setTimeout(() => tick.update((tick) => tick + 1), delay + 30);
  }
};

function timer(key: string, duration: number): boolean {
  tick();
  const left = (MARKS[key] || 0) + duration - Date.now();
  return left > 0;
}

/** owner: restarts the phase whenever `sig` changes identity (remounting with unchanged data does not replay it) */
export function skeletonOwner(key: string, signal: any, duration = 700): boolean {
  if (!(key in SIGNALS) || !Object.is(SIGNALS[key], signal)) {
    SIGNALS[key] = signal;
    MARKS[key] = Date.now();
    bumpAt(duration);
  }
  return timer(key, duration);
}
/** follower: reads the phase without starting one */
export const skeletonFollow = (key: string, duration = 700) => timer(key, duration);
export function lazyLoading(key: string, on = true, min = 350, spread = 900): boolean {
  tick();
  if (DONE[key]) {
    return false;
  }
  if (on && !PENDING[key]) {
    PENDING[key] = 1;
    const hash = [...key].reduce((accumulator, char) => (accumulator * 31 + char.charCodeAt(0)) | 0, 0);
    setTimeout(
      () => {
        DONE[key] = 1;
        tick.update((tick) => tick + 1);
      },
      min + (Math.abs(hash) % spread),
    );
  }
  return true;
}

/** search-term loader: every change to a non-empty term shows the skeleton for `ms` after the last keystroke.
 *  Call in an injection context. */
export function searchSkeleton(term: () => string, duration = SKELETON_MILLISECONDS.search): Signal<boolean> {
  const on = signal(false);
  const state: { isFirst: boolean; timer: any; last: string | null } = { isFirst: true, timer: 0, last: null };
  effect(() => {
    const trimmed = (term() || '').trim();
    if (trimmed === state.last) {
      return;
    }
    state.last = trimmed;
    clearTimeout(state.timer);
    if (state.isFirst) {
      state.isFirst = false;
      if (!trimmed) {
        return;
      }
    }
    if (!trimmed) {
      on.set(false);
      return;
    }
    on.set(true);
    state.timer = setTimeout(() => on.set(false), duration);
  });
  inject(DestroyRef).onDestroy(() => clearTimeout(state.timer));
  return on;
}

export const skeletonWidth = <T>(index: number, list: T[]): T => list[index % list.length];
