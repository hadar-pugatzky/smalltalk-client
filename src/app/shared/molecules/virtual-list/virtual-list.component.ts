import { range } from '@core/domain/array.util';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  computed,
  effect,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { AtInfView } from '@shared/types/virtual-list.types';

/**
 * Fake-latency paged list for @-mention / #capsule menus (prototype: useAtInfinite).
 * Usage: create once per component with `new AtInfinite(() => items, () => resetKey)`.
 */
export class AtInfinite<T> {
  private _$st = signal<{ key: any; n: number; loading: boolean }>({ key: undefined, n: 0, loading: true });
  private _tk = 0;
  constructor(
    private _all: () => T[],
    private _key: () => any,
    private _page = 12,
  ) {
    effect(() => {
      const k = this._key();
      const t = ++this._tk;
      this._$st.set({ key: k, n: 0, loading: true });
      setTimeout(() => {
        if (this._tk === t) {
          this._$st.set({ key: k, n: Math.min(this._page, this._all().length), loading: false });
        }
      }, 320);
    });
  }
  public readonly $items = computed(() => this._all().slice(0, this._$st().n));
  public readonly $total = computed(() => this._all().length);
  public readonly $loading = computed(() => this._$st().loading);
  public readonly $more = computed(() => this._$st().n < this._all().length);
  public loadMore(): void {
    const s = this._$st();
    if (s.loading || s.n >= this._all().length) {
      return;
    }
    const t = this._tk;
    this._$st.set({ ...s, loading: true });
    setTimeout(() => {
      if (this._tk === t) {
        this._$st.set({ ...s, n: Math.min(s.n + this._page, this._all().length), loading: false });
      }
    }, 450);
  }
}

/** Molecule · virtualized list with skeleton rows */
@Component({
  selector: 'app-at-vlist',
  standalone: true,
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './virtual-list.component.scss',
  templateUrl: './virtual-list.component.html',
})
export class AtVListComponent {
  public readonly $inf = input.required<AtInfView<any>>({ alias: 'inf' });
  public readonly $rowH = input(42, { alias: 'rowH' });
  public readonly $maxRows = input(8, { alias: 'maxRows' });
  public readonly $active = input<number | null>(null, { alias: 'active' });
  public readonly $empty = input('', { alias: 'empty' });
  public readonly $row = input.required<TemplateRef<any>>({ alias: 'row' });
  private _$sc = viewChild<ElementRef<HTMLElement>>('sc');
  public readonly $st = signal(0);

  public readonly $n = computed(() => this.$inf().items.length);
  public readonly $sk = computed(() => {
    const f = this.$inf(),
      n = this.$n();
    return f.loading ? (n ? Math.min(3, f.total - n) : Math.min(6, Math.max(3, f.total))) : f.more ? 2 : 0;
  });
  public readonly $rows = computed(() => this.$n() + this.$sk());
  public readonly $h = computed(() => Math.max(1, Math.min(this.$rows(), this.$maxRows())) * this.$rowH());
  public readonly $win = computed(() => {
    const rh = this.$rowH(),
      s = Math.max(0, Math.floor(this.$st() / rh) - 4),
      e = Math.min(this.$rows(), Math.ceil((this.$st() + this.$h()) / rh) + 4);
    const out: number[] = [];
    range(s, e).forEach((i) => {
      out.push(i);
    });
    return out;
  });

  constructor() {
    effect(() => {
      const f = this.$inf();
      if (!f.loading && f.more && this.$st() + this.$h() >= this.$n() * this.$rowH() - this.$rowH() * 2) {
        queueMicrotask(() => f.loadMore());
      }
    });
    effect(() => {
      const f = this.$inf();
      if (!f.loading && !this.$n()) {
        const el = this._$sc()?.nativeElement;
        if (el) {
          el.scrollTop = 0;
        }
        queueMicrotask(() => this.$st.set(0));
      }
    });
    effect(() => {
      const a = this.$active(),
        el = this._$sc()?.nativeElement,
        rh = this.$rowH();
      if (!el || a == null || a < 0) {
        return;
      }
      const y = a * rh;
      if (y < el.scrollTop) {
        el.scrollTop = y;
      } else if (y + rh > el.scrollTop + el.clientHeight) {
        el.scrollTop = y + rh - el.clientHeight;
      }
    });
  }
  public onScroll(e: Event): void {
    this.$st.set((e.currentTarget as HTMLElement).scrollTop);
  }
}
