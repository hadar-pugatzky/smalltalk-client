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
    const live = { ticket: 0 };
    effect(() => {
      const searchTerm = getQuery();
      if (!enabled()) {
        return;
      }
      const hit = Capsules.cached(searchTerm);
      if (hit) {
        this.$state.set({ q: searchTerm, items: hit, loading: false });
        return;
      }
      const ticket = ++live.ticket;
      this.$state.update((state) => ({ ...state, loading: true }));
      Capsules.search(searchTerm).then((items) => {
        if (ticket === live.ticket) {
          this.$state.set({ q: searchTerm, items, loading: false });
        }
      });
    });
  }
}
