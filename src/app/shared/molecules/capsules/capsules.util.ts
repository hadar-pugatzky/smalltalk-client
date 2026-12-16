import { signal, effect } from '@angular/core';
import { Capsule } from '@core/types/capsules.types';
import { Capsules } from '@core/domain/capsules.util';

/** async capsule-name search (cached) — prototype useCapSearch */
export class CapsuleSearch {
  public readonly $state = signal<{ q: string | null; items: Capsule[]; loading: boolean }>({
    q: null,
    items: [],
    loading: false,
  });
  constructor(getQuery: () => string, enabled: () => boolean) {
    const live = { n: 0 };
    effect(() => {
      const query = getQuery();
      if (!enabled()) {
        return;
      }
      const hit = Capsules.cached(query);
      if (hit) {
        this.$state.set({ q: query, items: hit, loading: false });
        return;
      }
      const ticket = ++live.n;
      this.$state.update((state) => ({ ...state, loading: true }));
      Capsules.search(query).then((items) => {
        if (ticket === live.n) {
          this.$state.set({ q: query, items, loading: false });
        }
      });
    });
  }
}
