import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { SkelNoteComponent } from '@shared/atoms/skeleton/skel-note.component';

/**
 * Infinite reveal (prototype: useInfinite) — shows `items` in pages; a sentinel near the bottom of the
 * closest `.scroll` asks for the next page after a short fake latency.
 */
export class Infinite<T> {
  /** revealed count, valid only for the reset key it was recorded under */
  private _$st = signal<{ key: any; n: number; busy: boolean }>({ key: undefined, n: 0, busy: false });
  private _t: any = 0;
  constructor(
    private _items: () => T[],
    private _resetKey: () => any,
    private _page = 20,
    private _step = _page,
  ) {}
  private _$cur = computed(() => {
    const s = this._$st(),
      k = this._resetKey();
    return s.key === k ? s : { key: k, n: this._page, busy: false };
  });
  public readonly $shown = computed(() => this._items().slice(0, this._$cur().n));
  public readonly $more = computed(() => this._$cur().n < this._items().length);
  public readonly $busy = computed(() => this._$cur().busy);
  public request(): void {
    const c = this._$cur();
    if (c.busy || !this.$more()) {
      return;
    }
    this._$st.set({ ...c, busy: true });
    clearTimeout(this._t);
    this._t = setTimeout(() => {
      const k = this._resetKey();
      if (k === c.key) {
        this._$st.set({ key: k, n: c.n + this._step, busy: false });
      }
    }, 550);
  }
  public destroy(): void {
    clearTimeout(this._t);
  }
}

/** Molecule · the sentinel row; projects its skeleton while a page loads. */
@Component({
  selector: 'app-inf-sentinel',
  standalone: true,
  imports: [SkelNoteComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './infinite-scroll.component.scss',
  templateUrl: './infinite-scroll.component.html',
})
export class InfSentinelComponent implements AfterViewInit, OnDestroy {
  public readonly $inf = input.required<Infinite<any>>({ alias: 'inf' });
  private _host = inject(ElementRef<HTMLElement>);
  private _io: IntersectionObserver | null = null;
  constructor() {
    // re-arm after each page: the observer only fires on transitions, so re-observe when busy ends
    effect(() => {
      const isB = this.$inf().$busy();
      this.$inf().$more();
      if (!isB) {
        queueMicrotask(() => this._arm());
      }
    });
  }
  public ngAfterViewInit(): void {
    this._arm();
  }
  private _arm(): void {
    this._io?.disconnect();
    const el = (this._host.nativeElement as HTMLElement).querySelector('.inf-sent');
    if (!el) {
      return;
    }
    this._io = new IntersectionObserver(
      (es) => {
        if (es[0].isIntersecting) {
          this.$inf().request();
        }
      },
      { root: el.closest('.scroll'), rootMargin: '0px 0px 120px 0px' },
    );
    this._io.observe(el);
  }
  public ngOnDestroy(): void {
    this._io?.disconnect();
  }
}
