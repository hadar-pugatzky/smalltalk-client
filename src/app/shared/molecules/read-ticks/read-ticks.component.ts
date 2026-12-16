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
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { ReadPopComponent } from './read-pop.component';
import { lazyLoading } from '@core/ui-state/skeleton-clock.util';
import { Reads } from '@core/domain/read-receipts.util';
import { ReadRow } from '@shared/types/read-ticks.types';
import { SEEN_MS } from '@shared/consts/read-ticks.consts';

/** Molecule · ticks on one message; counts it as seen after the bubble stays ≥50% visible for SEEN_MS. */
@Component({
  selector: 'app-read-ticks',
  standalone: true,
  imports: [TickGlyphComponent, SkelComponent, ReadPopComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './read-ticks.component.scss',
  templateUrl: './read-ticks.component.html',
})
export class ReadTicksComponent implements AfterViewInit, OnDestroy {
  public readonly $chatId = input.required<string>({ alias: 'chatId' });
  public readonly $msgId = input.required<string>({ alias: 'msgId' });
  public readonly $time = input<string>('', { alias: 'time' });
  public readonly $rect = signal<DOMRect | null>(null);
  private _$anchor = viewChild.required<ElementRef<HTMLElement>>('anchor');
  private _io: IntersectionObserver | null = null;
  private _t: any = null;
  public readonly $ld = computed(() => lazyLoading('m:' + this.$chatId() + ':' + this.$msgId()));
  public readonly $list = computed(() => {
    Reads.version();
    return Reads.forMsg(this.$chatId(), this.$msgId());
  });
  public readonly $st = computed(() => {
    const l = this.$list();
    return !l.length ? 'none' : l.some((r) => r.id === 'me') ? 'me' : 'others';
  });
  public readonly $label = computed(() => {
    const s = this.$st(),
      n = this.$list().length;
    return s === 'none'
      ? 'אף אחד לא קרא את ההודעה עדיין'
      : s === 'me'
        ? `נקרא על ידך ועוד ${n - 1} · לחץ לפירוט`
        : `נקרא על ידי ${n} · לחץ לפירוט`;
  });
  public readonly $rows = computed<ReadRow[]>(() =>
    this.$list().map((r) => {
      const a = Reads.byId[r.id],
        t = Reads.readTime(this.$time(), r.off);
      return { ...a, time: t.time, next: t.next };
    }),
  );
  private _vz = () => {
    if (document.hidden) {
      this._stop();
    }
  };
  private _stop() {
    clearTimeout(this._t);
    this._t = null;
  }
  public ngAfterViewInit(): void {
    const a = this._$anchor().nativeElement;
    const el = a.closest('.bubble') || (a.parentElement && a.parentElement.parentElement);
    if (!el || typeof IntersectionObserver === 'undefined') {
      return;
    }
    this._io = new IntersectionObserver(
      (es) => {
        const e = es[es.length - 1];
        const isVis =
          e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= innerHeight * 0.4);
        if (isVis && !document.hidden) {
          if (!this._t) {
            this._t = setTimeout(() => {
              this._t = null;
              Reads.markSeen(this.$chatId(), this.$msgId());
              this._io?.disconnect();
            }, SEEN_MS);
          }
        } else {
          this._stop();
        }
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    this._io.observe(el);
    document.addEventListener('visibilitychange', this._vz);
  }
  public ngOnDestroy(): void {
    this._stop();
    this._io?.disconnect();
    document.removeEventListener('visibilitychange', this._vz);
  }
}
