import {
  Component,
  ChangeDetectionStrategy,
  AfterViewInit,
  OnDestroy,
  input,
  viewChild,
  ElementRef,
  computed,
  signal,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { PvSlideComponent } from './pv-slide.component';
import { fileKindColor } from '@core/domain/file-kinds.util';
import { pvLang } from '@core/domain/file-content.util';
import { range } from './viewer-stages.util';

@Component({
  selector: 'st-pv-slides-stage',
  standalone: true,
  imports: [IconComponent, PvSlideComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-slides-stage.component.scss',
  templateUrl: './pv-slides-stage.component.html',
})
export class PvSlidesStageComponent implements AfterViewInit, OnDestroy {
  readonly att = input.required<any>();
  private main = viewChild<ElementRef<HTMLElement>>('main');
  readonly pptColor = fileKindColor('ppt');
  readonly lang = computed(() => pvLang(this.att().name));
  readonly total = computed(() => this.att().pages || 10);
  readonly slides = computed(() => range(this.total()));
  readonly cur = signal(0);
  readonly sc = signal(0.8);
  private ro: ResizeObserver | null = null;
  ngAfterViewInit(): void {
    const el = this.main()?.nativeElement;
    if (!el) return;
    this.ro = new ResizeObserver(() =>
      this.sc.set(Math.max(0.2, Math.min(el.clientWidth / 800, el.clientHeight / 450))),
    );
    this.ro.observe(el);
  }
  ngOnDestroy(): void {
    this.ro?.disconnect();
  }
}
