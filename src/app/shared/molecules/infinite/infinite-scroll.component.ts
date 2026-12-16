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
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';

/**
 * Infinite reveal (prototype: useInfinite) — shows `items` in pages; a sentinel near the bottom of the
 * closest `.scroll` asks for the next page after a short fake latency.
 */
export class Infinite<T> {
  /** revealed count, valid only for the reset key it was recorded under */
  private _$state = signal<{ key: any; shownCount: number; busy: boolean }>({ key: undefined, shownCount: 0, busy: false });
  private _timer: any = 0;
  constructor(
    private _items: () => T[],
    private _resetKey: () => any,
    private _page = 20,
    private _step = _page,
  ) {}
  private _$current = computed(() => {
    const state = this._$state(),
      key = this._resetKey();
    return state.key === key ? state : { key: key, shownCount: this._page, busy: false };
  });
  public readonly $shown = computed(() => this._items().slice(0, this._$current().shownCount));
  public readonly $more = computed(() => this._$current().shownCount < this._items().length);
  public readonly $busy = computed(() => this._$current().busy);
  public request(): void {
    const current = this._$current();
    if (current.busy || !this.$more()) {
      return;
    }
    this._$state.set({ ...current, busy: true });
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      const key = this._resetKey();
      if (key === current.key) {
        this._$state.set({ key: key, shownCount: current.shownCount + this._step, busy: false });
      }
    }, 550);
  }
  public destroy(): void {
    clearTimeout(this._timer);
  }
}

/** Molecule · the sentinel row; projects its skeleton while a page loads. */
@Component({
  selector: 'app-infinite-sentinel',
  standalone: true,
  imports: [SkeletonNoteComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './infinite-scroll.component.scss',
  templateUrl: './infinite-scroll.component.html',
})
export class InfiniteSentinelComponent implements AfterViewInit, OnDestroy {
  public readonly $infinite = input.required<Infinite<any>>({ alias: 'infinite' });
  private _host = inject(ElementRef<HTMLElement>);
  private _io: IntersectionObserver | null = null;
  constructor() {
    // re-arm after each page: the observer only fires on transitions, so re-observe when busy ends
    effect(() => {
      const isBusy = this.$infinite().$busy();
      this.$infinite().$more();
      if (!isBusy) {
        queueMicrotask(() => this._arm());
      }
    });
  }
  public ngAfterViewInit(): void {
    this._arm();
  }
  private _arm(): void {
    this._io?.disconnect();
    const element = (this._host.nativeElement as HTMLElement).querySelector('.infinite-sentinel');
    if (!element) {
      return;
    }
    this._io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          this.$infinite().request();
        }
      },
      { root: element.closest('.scroll'), rootMargin: '0px 0px 120px 0px' },
    );
    this._io.observe(element);
  }
  public ngOnDestroy(): void {
    this._io?.disconnect();
  }
}
