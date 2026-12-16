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
import { PreviewSlideComponent } from './preview-slide.component';
import { fileKindColor } from '@core/domain/file-kinds.util';
import { previewLang } from '@core/domain/file-content.util';
import { range } from '@core/domain/array.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

@Component({
  selector: 'app-preview-slides-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent, PreviewSlideComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './preview-slides-stage.component.scss',
  templateUrl: './preview-slides-stage.component.html',
})
export class PreviewSlidesStageComponent implements AfterViewInit, OnDestroy {
  public readonly $attachment = input.required<any>({ alias: 'attachment' });
  private _$main = viewChild<ElementRef<HTMLElement>>('main');
  public readonly pptColor = fileKindColor('ppt');
  public readonly $lang = computed(() => previewLang(this.$attachment().name));
  public readonly $total = computed(() => this.$attachment().pages || 10);
  public readonly $slides = computed(() => range(this.$total()));
  public readonly $current = signal(0);
  public readonly $scroller = signal(0.8);
  private _resizeObserver: ResizeObserver | null = null;
  public ngAfterViewInit(): void {
    const element = this._$main()?.nativeElement;
    if (!element) {
      return;
    }
    this._resizeObserver = new ResizeObserver(() =>
      this.$scroller.set(Math.max(0.2, Math.min(element.clientWidth / 800, element.clientHeight / 450))),
    );
    this._resizeObserver.observe(element);
  }
  public ngOnDestroy(): void {
    this._resizeObserver?.disconnect();
  }
}
