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
  selector: 'app-audio-att',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './audio-att.component.scss',
  templateUrl: './audio-att.component.html',
})
export class AudioAttComponent implements AfterViewInit, OnDestroy {
  public readonly $att = input.required<any>({ alias: 'att' });
  public readonly open = output<void>();
  public readonly request = output<void>();
  public readonly ctx = output<MouseEvent>();
  private _$wave = viewChild<ElementRef<HTMLElement>>('wave');
  public readonly REQ = ST_REQ_ICON;
  public readonly ext = /\.[^.]+$/;
  public readonly fmt = pvFmt;
  public readonly $present = computed(() => this.$att().state === 'present');
  public readonly $music = computed(() => this.$att().kind === 'music');
  public readonly $total = computed(() => pvDurSec(this.$att().dur));
  public readonly $tip = computed(() => rqTip(this.$att().state, 'הקלטה'));
  public readonly $t = signal(0);
  public readonly $on = signal(false);
  public readonly $rate = signal(1);
  public readonly $nb = signal(40);
  public readonly $bars = computed(() => {
    const r = pvRand(pvHash(this.$att().name));
    return Array.from({ length: this.$nb() }, (_, i) => 12 + Math.abs(Math.sin(i * 0.37 + r() * 2)) * 70 + r() * 18);
  });
  private _raf = 0;
  private _ro: ResizeObserver | null = null;
  public min100 = (v: number) => Math.min(100, v);
  public ngAfterViewInit(): void {
    const el = this._$wave()?.nativeElement;
    if (!el) {
      return;
    }
    const upd = () => {
      const w = el.clientWidth;
      if (w) {
        this.$nb.set(Math.max(16, Math.floor((w + 2) / 5)));
      }
    };
    upd();
    this._ro = new ResizeObserver(upd);
    this._ro.observe(el);
  }
  public toggle(): void {
    if (this.$on()) {
      this.$on.set(false);
      cancelAnimationFrame(this._raf);
      return;
    }
    this.$on.set(true);
    const clock = { last: performance.now() };
    const f = (now: number) => {
      const dt = (now - clock.last) / 1000;
      clock.last = now;
      const n = this.$t() + dt * this.$rate();
      if (n >= this.$total()) {
        this.$on.set(false);
        this.$t.set(0);
        return;
      }
      this.$t.set(n);
      this._raf = requestAnimationFrame(f);
    };
    this._raf = requestAnimationFrame(f);
  }
  public cycleRate(): void {
    this.$rate.update((r) => (r === 1 ? 1.5 : r === 1.5 ? 2 : 1));
  }
  public seek(e: PointerEvent): void {
    if (this.$present()) {
      pvDragSeek(e, this._$wave()!.nativeElement, (f: number) => this.$t.set(f * this.$total()));
    }
  }
  public ngOnDestroy(): void {
    cancelAnimationFrame(this._raf);
    this._ro?.disconnect();
  }
}
