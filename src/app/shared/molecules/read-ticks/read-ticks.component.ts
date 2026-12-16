import {
  Component,
  ChangeDetectionStrategy,
  AfterViewInit,
  OnDestroy,
  input,
  signal,
  viewChild,
  ElementRef,
  computed,
} from '@angular/core';
import { TickGlyphComponent } from './tick-glyph.component';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { ReadPopoverComponent } from './read-popover.component';
import { lazyLoading } from '@core/ui-state/skeleton-clock.util';
import { Reads } from '@core/domain/read-receipts.util';
import { ReadRow } from '@shared/types/read-ticks.types';
import { SEEN_MILLISECONDS } from '@shared/consts/read-ticks.consts';

/** Molecule · ticks on one message; counts it as seen after the bubble stays ≥50% visible for SEEN_MS. */
@Component({
  selector: 'app-read-ticks',
  standalone: true,
  imports: [TickGlyphComponent, SkeletonComponent, ReadPopoverComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './read-ticks.component.scss',
  templateUrl: './read-ticks.component.html',
})
export class ReadTicksComponent implements AfterViewInit, OnDestroy {
  public readonly $chatId = input.required<string>({ alias: 'chatId' });
  public readonly $messageId = input.required<string>({ alias: 'messageId' });
  public readonly $time = input<string>('', { alias: 'time' });
  public readonly $rect = signal<DOMRect | null>(null);
  private _$anchor = viewChild.required<ElementRef<HTMLElement>>('anchor');
  private _io: IntersectionObserver | null = null;
  private _timer: any = null;
  public readonly $loading = computed(() => lazyLoading('m:' + this.$chatId() + ':' + this.$messageId()));
  public readonly $list = computed(() => {
    Reads.version();
    return Reads.forMessage(this.$chatId(), this.$messageId());
  });
  public readonly $status = computed(() => {
    const list = this.$list();
    return !list.length ? 'none' : list.some((reader) => reader.id === 'me') ? 'me' : 'others';
  });
  public readonly $label = computed(() => {
    const status = this.$status(),
      count = this.$list().length;
    return status === 'none'
      ? 'אף אחד לא קרא את ההודעה עדיין'
      : status === 'me'
        ? `נקרא על ידך ועוד ${count - 1} · לחץ לפירוט`
        : `נקרא על ידי ${count} · לחץ לפירוט`;
  });
  public readonly $rows = computed<ReadRow[]>(() =>
    this.$list().map((reader) => {
      const analyst = Reads.byId[reader.id],
        readTime = Reads.readTime(this.$time(), reader.off);
      return { ...analyst, time: readTime.time, next: readTime.next };
    }),
  );
  private _onVisibilityChange = () => {
    if (document.hidden) {
      this._stop();
    }
  };
  private _stop() {
    clearTimeout(this._timer);
    this._timer = null;
  }
  public ngAfterViewInit(): void {
    const anchor = this._$anchor().nativeElement;
    const bubble = anchor.closest('.bubble') || (anchor.parentElement && anchor.parentElement.parentElement);
    if (!bubble || typeof IntersectionObserver === 'undefined') {
      return;
    }
    this._io = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        const isVisible =
          entry.isIntersecting &&
          (entry.intersectionRatio >= 0.5 || entry.intersectionRect.height >= innerHeight * 0.4);
        if (isVisible && !document.hidden) {
          if (!this._timer) {
            this._timer = setTimeout(() => {
              this._timer = null;
              Reads.markSeen(this.$chatId(), this.$messageId());
              this._io?.disconnect();
            }, SEEN_MILLISECONDS);
          }
        } else {
          this._stop();
        }
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    this._io.observe(bubble);
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  }
  public ngOnDestroy(): void {
    this._stop();
    this._io?.disconnect();
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
  }
}
