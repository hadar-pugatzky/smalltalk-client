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
import { AtInfiniteView } from '@shared/types/virtual-list.types';

/**
 * Fake-latency paged list for @-mention / #capsule menus (prototype: useAtInfinite).
 * Usage: create once per component with `new AtInfinite(() => items, () => resetKey)`.
 */
export class AtInfinite<T> {
  private _$state = signal<{ key: any; shownCount: number; loading: boolean }>({ key: undefined, shownCount: 0, loading: true });
  private _ticket = 0;
  constructor(
    private _all: () => T[],
    private _key: () => any,
    private _page = 12,
  ) {
    effect(() => {
      const key = this._key();
      const ticket = ++this._ticket;
      this._$state.set({ key: key, shownCount: 0, loading: true });
      setTimeout(() => {
        if (this._ticket === ticket) {
          this._$state.set({ key: key, shownCount: Math.min(this._page, this._all().length), loading: false });
        }
      }, 320);
    });
  }
  public readonly $items = computed(() => this._all().slice(0, this._$state().shownCount));
  public readonly $total = computed(() => this._all().length);
  public readonly $loading = computed(() => this._$state().loading);
  public readonly $more = computed(() => this._$state().shownCount < this._all().length);
  public loadMore(): void {
    const state = this._$state();
    if (state.loading || state.shownCount >= this._all().length) {
      return;
    }
    const ticket = this._ticket;
    this._$state.set({ ...state, loading: true });
    setTimeout(() => {
      if (this._ticket === ticket) {
        this._$state.set({ ...state, shownCount: Math.min(state.shownCount + this._page, this._all().length), loading: false });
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
export class AtVirtualListComponent {
  public readonly $infinite = input.required<AtInfiniteView<any>>({ alias: 'infinite' });
  public readonly $rowHeight = input(42, { alias: 'rowHeight' });
  public readonly $maxRows = input(8, { alias: 'maxRows' });
  public readonly $active = input<number | null>(null, { alias: 'active' });
  public readonly $empty = input('', { alias: 'empty' });
  public readonly $row = input.required<TemplateRef<any>>({ alias: 'row' });
  private _$scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  public readonly $scrollTop = signal(0);

  public readonly $itemCount = computed(() => this.$infinite().items.length);
  public readonly $skeleton = computed(() => {
    const infiniteView = this.$infinite(),
      count = this.$itemCount();
    return infiniteView.loading
      ? count
        ? Math.min(3, infiniteView.total - count)
        : Math.min(6, Math.max(3, infiniteView.total))
      : infiniteView.more
        ? 2
        : 0;
  });
  public readonly $rows = computed(() => this.$itemCount() + this.$skeleton());
  public readonly $height = computed(() => Math.max(1, Math.min(this.$rows(), this.$maxRows())) * this.$rowHeight());
  public readonly $window = computed(() => {
    const rowHeight = this.$rowHeight(),
      start = Math.max(0, Math.floor(this.$scrollTop() / rowHeight) - 4),
      end = Math.min(this.$rows(), Math.ceil((this.$scrollTop() + this.$height()) / rowHeight) + 4);
    const out: number[] = [];
    range(start, end).forEach((index) => {
      out.push(index);
    });
    return out;
  });

  constructor() {
    effect(() => {
      const infiniteView = this.$infinite();
      if (
        !infiniteView.loading &&
        infiniteView.more &&
        this.$scrollTop() + this.$height() >= this.$itemCount() * this.$rowHeight() - this.$rowHeight() * 2
      ) {
        queueMicrotask(() => infiniteView.loadMore());
      }
    });
    effect(() => {
      const infiniteView = this.$infinite();
      if (!infiniteView.loading && !this.$itemCount()) {
        const element = this._$scroller()?.nativeElement;
        if (element) {
          element.scrollTop = 0;
        }
        queueMicrotask(() => this.$scrollTop.set(0));
      }
    });
    effect(() => {
      const active = this.$active(),
        element = this._$scroller()?.nativeElement,
        rowHeight = this.$rowHeight();
      if (!element || active == null || active < 0) {
        return;
      }
      const offset = active * rowHeight;
      if (offset < element.scrollTop) {
        element.scrollTop = offset;
      } else if (offset + rowHeight > element.scrollTop + element.clientHeight) {
        element.scrollTop = offset + rowHeight - element.clientHeight;
      }
    });
  }
  public onScroll(event: Event): void {
    this.$scrollTop.set((event.currentTarget as HTMLElement).scrollTop);
  }
}
