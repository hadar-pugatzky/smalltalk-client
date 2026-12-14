import {
  Component,
  ChangeDetectionStrategy,
  AfterViewInit,
  OnDestroy,
  input,
  output,
  viewChild,
  ElementRef,
  computed,
  signal,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
import { pvFmt, pvDurSec, pvRand, pvHash, pvDragSeek } from '@core/domain/file-content.util';
import { rqTip } from './attachment.util';

/** Molecule · voice note / music player with a seekable waveform */
@Component({
  selector: 'st-audio-att',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './audio-att.component.scss',
  templateUrl: './audio-att.component.html',
})
export class AudioAttComponent implements AfterViewInit, OnDestroy {
  readonly att = input.required<any>();
  readonly open = output<void>();
  readonly request = output<void>();
  readonly ctx = output<MouseEvent>();
  private wave = viewChild<ElementRef<HTMLElement>>('wave');
  readonly REQ = ST_REQ_ICON;
  readonly ext = /\.[^.]+$/;
  readonly fmt = pvFmt;
  readonly present = computed(() => this.att().state === 'present');
  readonly music = computed(() => this.att().kind === 'music');
  readonly total = computed(() => pvDurSec(this.att().dur));
  readonly tip = computed(() => rqTip(this.att().state, 'הקלטה'));
  readonly t = signal(0);
  readonly on = signal(false);
  readonly rate = signal(1);
  readonly nb = signal(40);
  readonly bars = computed(() => {
    const r = pvRand(pvHash(this.att().name));
    return Array.from({ length: this.nb() }, (_, i) => 12 + Math.abs(Math.sin(i * 0.37 + r() * 2)) * 70 + r() * 18);
  });
  private raf = 0;
  private ro: ResizeObserver | null = null;
  min100 = (v: number) => Math.min(100, v);
  ngAfterViewInit(): void {
    const el = this.wave()?.nativeElement;
    if (!el) return;
    const upd = () => {
      const w = el.clientWidth;
      if (w) this.nb.set(Math.max(16, Math.floor((w + 2) / 5)));
    };
    upd();
    this.ro = new ResizeObserver(upd);
    this.ro.observe(el);
  }
  toggle(): void {
    if (this.on()) {
      this.on.set(false);
      cancelAnimationFrame(this.raf);
      return;
    }
    this.on.set(true);
    let last = performance.now();
    const f = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const n = this.t() + dt * this.rate();
      if (n >= this.total()) {
        this.on.set(false);
        this.t.set(0);
        return;
      }
      this.t.set(n);
      this.raf = requestAnimationFrame(f);
    };
    this.raf = requestAnimationFrame(f);
  }
  cycleRate(): void {
    this.rate.update((r) => (r === 1 ? 1.5 : r === 1.5 ? 2 : 1));
  }
  seek(e: PointerEvent): void {
    if (this.present()) pvDragSeek(e, this.wave()!.nativeElement, (f: number) => this.t.set(f * this.total()));
  }
  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
  }
}
