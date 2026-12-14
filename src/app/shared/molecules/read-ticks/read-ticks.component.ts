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
  selector: 'st-read-ticks',
  standalone: true,
  imports: [TickGlyphComponent, SkelComponent, ReadPopComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './read-ticks.component.scss',
  templateUrl: './read-ticks.component.html',
})
export class ReadTicksComponent implements AfterViewInit, OnDestroy {
  readonly chatId = input.required<string>();
  readonly msgId = input.required<string>();
  readonly time = input<string>('');
  readonly rect = signal<DOMRect | null>(null);
  private anchor = viewChild.required<ElementRef<HTMLElement>>('anchor');
  private io: IntersectionObserver | null = null;
  private t: any = null;
  readonly ld = computed(() => lazyLoading('m:' + this.chatId() + ':' + this.msgId()));
  readonly list = computed(() => {
    Reads.version();
    return Reads.forMsg(this.chatId(), this.msgId());
  });
  readonly st = computed(() => {
    const l = this.list();
    return !l.length ? 'none' : l.some((r) => r.id === 'me') ? 'me' : 'others';
  });
  readonly label = computed(() => {
    const s = this.st(),
      n = this.list().length;
    return s === 'none'
      ? 'אף אחד לא קרא את ההודעה עדיין'
      : s === 'me'
        ? `נקרא על ידך ועוד ${n - 1} · לחץ לפירוט`
        : `נקרא על ידי ${n} · לחץ לפירוט`;
  });
  readonly rows = computed<ReadRow[]>(() =>
    this.list().map((r) => {
      const a = Reads.byId[r.id],
        t = Reads.readTime(this.time(), r.off);
      return { ...a, time: t.time, next: t.next };
    }),
  );
  private vz = () => {
    if (document.hidden) this.stop();
  };
  private stop() {
    clearTimeout(this.t);
    this.t = null;
  }
  ngAfterViewInit(): void {
    const a = this.anchor().nativeElement;
    const el = a.closest('.bubble') || (a.parentElement && a.parentElement.parentElement);
    if (!el || typeof IntersectionObserver === 'undefined') return;
    this.io = new IntersectionObserver(
      (es) => {
        const e = es[es.length - 1];
        const vis = e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= innerHeight * 0.4);
        if (vis && !document.hidden) {
          if (!this.t)
            this.t = setTimeout(() => {
              this.t = null;
              Reads.markSeen(this.chatId(), this.msgId());
              this.io?.disconnect();
            }, SEEN_MS);
        } else this.stop();
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    this.io.observe(el);
    document.addEventListener('visibilitychange', this.vz);
  }
  ngOnDestroy(): void {
    this.stop();
    this.io?.disconnect();
    document.removeEventListener('visibilitychange', this.vz);
  }
}
