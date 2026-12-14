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
  private st = signal<{ key: any; n: number; loading: boolean }>({ key: undefined, n: 0, loading: true });
  private tk = 0;
  constructor(
    private all: () => T[],
    private key: () => any,
    private page = 12,
  ) {
    effect(() => {
      const k = this.key();
      const t = ++this.tk;
      this.st.set({ key: k, n: 0, loading: true });
      setTimeout(() => {
        if (this.tk === t) this.st.set({ key: k, n: Math.min(this.page, this.all().length), loading: false });
      }, 320);
    });
  }
  readonly items = computed(() => this.all().slice(0, this.st().n));
  readonly total = computed(() => this.all().length);
  readonly loading = computed(() => this.st().loading);
  readonly more = computed(() => this.st().n < this.all().length);
  loadMore(): void {
    const s = this.st();
    if (s.loading || s.n >= this.all().length) return;
    const t = this.tk;
    this.st.set({ ...s, loading: true });
    setTimeout(() => {
      if (this.tk === t) this.st.set({ ...s, n: Math.min(s.n + this.page, this.all().length), loading: false });
    }, 450);
  }
}

/** Molecule · virtualized list with skeleton rows */
@Component({
  selector: 'st-at-vlist',
  standalone: true,
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './virtual-list.component.scss',
  templateUrl: './virtual-list.component.html',
})
export class AtVListComponent {
  readonly inf = input.required<AtInfView<any>>();
  readonly rowH = input(42);
  readonly maxRows = input(8);
  readonly active = input<number | null>(null);
  readonly empty = input('');
  readonly row = input.required<TemplateRef<any>>();
  private sc = viewChild<ElementRef<HTMLElement>>('sc');
  readonly st = signal(0);

  readonly n = computed(() => this.inf().items.length);
  readonly sk = computed(() => {
    const f = this.inf(),
      n = this.n();
    return f.loading ? (n ? Math.min(3, f.total - n) : Math.min(6, Math.max(3, f.total))) : f.more ? 2 : 0;
  });
  readonly rows = computed(() => this.n() + this.sk());
  readonly h = computed(() => Math.max(1, Math.min(this.rows(), this.maxRows())) * this.rowH());
  readonly win = computed(() => {
    const rh = this.rowH(),
      s = Math.max(0, Math.floor(this.st() / rh) - 4),
      e = Math.min(this.rows(), Math.ceil((this.st() + this.h()) / rh) + 4);
    const out: number[] = [];
    for (let i = s; i < e; i++) out.push(i);
    return out;
  });

  constructor() {
    effect(() => {
      const f = this.inf();
      if (!f.loading && f.more && this.st() + this.h() >= this.n() * this.rowH() - this.rowH() * 2)
        queueMicrotask(() => f.loadMore());
    });
    effect(() => {
      const f = this.inf();
      if (!f.loading && !this.n()) {
        const el = this.sc()?.nativeElement;
        if (el) el.scrollTop = 0;
        queueMicrotask(() => this.st.set(0));
      }
    });
    effect(() => {
      const a = this.active(),
        el = this.sc()?.nativeElement,
        rh = this.rowH();
      if (!el || a == null || a < 0) return;
      const y = a * rh;
      if (y < el.scrollTop) el.scrollTop = y;
      else if (y + rh > el.scrollTop + el.clientHeight) el.scrollTop = y + rh - el.clientHeight;
    });
  }
  onScroll(e: Event): void {
    this.st.set((e.currentTarget as HTMLElement).scrollTop);
  }
}
