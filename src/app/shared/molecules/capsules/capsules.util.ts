import { signal, effect } from '@angular/core';
import { Capsule } from '@core/types/capsules.types';
import { Caps } from '@core/domain/capsules.util';

/** async capsule-name search (cached) — prototype useCapSearch */
export class CapSearch {
  public readonly $st = signal<{ q: string | null; items: Capsule[]; loading: boolean }>({
    q: null,
    items: [],
    loading: false,
  });
  constructor(q: () => string, enabled: () => boolean) {
    const live = { n: 0 };
    effect(() => {
      const query = q();
      if (!enabled()) {
        return;
      }
      const hit = Caps.cached(query);
      if (hit) {
        this.$st.set({ q: query, items: hit, loading: false });
        return;
      }
      const t = ++live.n;
      this.$st.update((s) => ({ ...s, loading: true }));
      Caps.search(query).then((items) => {
        if (t === live.n) {
          this.$st.set({ q: query, items, loading: false });
        }
      });
    });
  }
}
