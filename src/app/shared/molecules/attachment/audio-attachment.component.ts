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
import { REQUEST_SEND_ICON } from '@shared/consts/attachment.consts';
import {
  previewFormat,
  previewDurationSeconds,
  previewRandom,
  previewHash,
  previewDragSeek,
} from '@core/domain/file-content.util';
import { requestTip } from './attachment.util';

/** Molecule · voice note / music player with a seekable waveform */
@Component({
  selector: 'app-audio-attachment',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './audio-attachment.component.scss',
  templateUrl: './audio-attachment.component.html',
})
export class AudioAttachmentComponent implements AfterViewInit, OnDestroy {
  public readonly $attachment = input.required<any>({ alias: 'attachment' });
  public readonly open = output<void>();
  public readonly request = output<void>();
  public readonly context = output<MouseEvent>();
  private _$wave = viewChild<ElementRef<HTMLElement>>('wave');
  public readonly REQUEST = REQUEST_SEND_ICON;
  public readonly extension = /\.[^.]+$/;
  public readonly format = previewFormat;
  public readonly $present = computed(() => this.$attachment().state === 'present');
  public readonly $music = computed(() => this.$attachment().kind === 'music');
  public readonly $total = computed(() => previewDurationSeconds(this.$attachment().dur));
  public readonly $tip = computed(() => requestTip(this.$attachment().state, 'הקלטה'));
  public readonly $time = signal(0);
  public readonly $on = signal(false);
  public readonly $rate = signal(1);
  public readonly $barCount = signal(40);
  public readonly $bars = computed(() => {
    const random = previewRandom(previewHash(this.$attachment().name));
    return Array.from(
      { length: this.$barCount() },
      (_, index) => 12 + Math.abs(Math.sin(index * 0.37 + random() * 2)) * 70 + random() * 18,
    );
  });
  private _animationFrame = 0;
  private _resizeObserver: ResizeObserver | null = null;
  public atMostHundred = (value: number) => Math.min(100, value);
  public ngAfterViewInit(): void {
    const element = this._$wave()?.nativeElement;
    if (!element) {
      return;
    }
    const update = () => {
      const width = element.clientWidth;
      if (width) {
        this.$barCount.set(Math.max(16, Math.floor((width + 2) / 5)));
      }
    };
    update();
    this._resizeObserver = new ResizeObserver(update);
    this._resizeObserver.observe(element);
  }
  public toggle(): void {
    if (this.$on()) {
      this.$on.set(false);
      cancelAnimationFrame(this._animationFrame);
      return;
    }
    this.$on.set(true);
    const clock = { last: performance.now() };
    const frame = (now: number) => {
      const delta = (now - clock.last) / 1000;
      clock.last = now;
      const next = this.$time() + delta * this.$rate();
      if (next >= this.$total()) {
        this.$on.set(false);
        this.$time.set(0);
        return;
      }
      this.$time.set(next);
      this._animationFrame = requestAnimationFrame(frame);
    };
    this._animationFrame = requestAnimationFrame(frame);
  }
  public cycleRate(): void {
    this.$rate.update((rate) => (rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1));
  }
  public seek(event: PointerEvent): void {
    if (this.$present()) {
      previewDragSeek(event, this._$wave()!.nativeElement, (fraction: number) =>
        this.$time.set(fraction * this.$total()),
      );
    }
  }
  public ngOnDestroy(): void {
    cancelAnimationFrame(this._animationFrame);
    this._resizeObserver?.disconnect();
  }
}
