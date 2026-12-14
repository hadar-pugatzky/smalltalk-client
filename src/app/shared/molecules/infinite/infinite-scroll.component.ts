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
import { SkelNoteComponent } from '@shared/atoms/skeleton/skeleton.component';

/**
 * Infinite reveal (prototype: useInfinite) — shows `items` in pages; a sentinel near the bottom of the
 * closest `.scroll` asks for the next page after a short fake latency.
 */
export class Infinite<T> {
  /** revealed count, valid only for the reset key it was recorded under */
  private st = signal<{ key: any; n: number; busy: boolean }>({ key: undefined, n: 0, busy: false });
  private t: any = 0;
  constructor(
    private items: () => T[],
    private resetKey: () => any,
    private page = 20,
    private step = page,
  ) {}
  private cur = computed(() => {
    const s = this.st(),
      k = this.resetKey();
    return s.key === k ? s : { key: k, n: this.page, busy: false };
  });
  readonly shown = computed(() => this.items().slice(0, this.cur().n));
  readonly more = computed(() => this.cur().n < this.items().length);
  readonly busy = computed(() => this.cur().busy);
  request(): void {
    const c = this.cur();
    if (c.busy || !this.more()) return;
    this.st.set({ ...c, busy: true });
    clearTimeout(this.t);
    this.t = setTimeout(() => {
      const k = this.resetKey();
      if (k === c.key) this.st.set({ key: k, n: c.n + this.step, busy: false });
    }, 550);
  }
  destroy(): void {
    clearTimeout(this.t);
  }
}

/** Molecule · the sentinel row; projects its skeleton while a page loads. */
@Component({
  selector: 'st-inf-sentinel',
  standalone: true,
  imports: [SkelNoteComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `@if (inf().more()) {
    <div class="inf-sent">
      @if (inf().busy()) {
        <ng-content /><st-skel-note text="טוען עוד…" />
      }
    </div>
  }`,
})
export class InfSentinelComponent implements AfterViewInit, OnDestroy {
  readonly inf = input.required<Infinite<any>>();
  private host = inject(ElementRef<HTMLElement>);
  private io: IntersectionObserver | null = null;
  constructor() {
    // re-arm after each page: the observer only fires on transitions, so re-observe when busy ends
    effect(() => {
      const b = this.inf().busy();
      this.inf().more();
      if (!b) queueMicrotask(() => this.arm());
    });
  }
  ngAfterViewInit(): void {
    this.arm();
  }
  private arm(): void {
    this.io?.disconnect();
    const el = (this.host.nativeElement as HTMLElement).querySelector('.inf-sent');
    if (!el) return;
    this.io = new IntersectionObserver(
      (es) => {
        if (es[0].isIntersecting) this.inf().request();
      },
      { root: el.closest('.scroll'), rootMargin: '0px 0px 120px 0px' },
    );
    this.io.observe(el);
  }
  ngOnDestroy(): void {
    this.io?.disconnect();
  }
}
