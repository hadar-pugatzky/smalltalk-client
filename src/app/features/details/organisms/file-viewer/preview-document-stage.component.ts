import {
  Component,
  ChangeDetectionStrategy,
  input,
  viewChild,
  ElementRef,
  viewChildren,
  computed,
  signal,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { PreviewDocumentPageComponent } from './preview-document-page.component';
import { previewLang, previewPages } from '@core/domain/file-content.util';
import { range } from '@core/domain/array.util';
import { fileKindColor } from '@core/domain/file-kinds.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

@Component({
  selector: 'app-preview-document-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent, PreviewDocumentPageComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './preview-document-stage.component.scss',
  templateUrl: './preview-document-stage.component.html',
})
export class PreviewDocumentStageComponent {
  public readonly $attachment = input.required<any>({ alias: 'attachment' });
  private _$scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private _$pages = viewChildren<ElementRef<HTMLElement>>('pageElement');
  public readonly pageWidth = 600;
  public readonly pageHeight = 776;
  public round = Math.round;
  public readonly $word = computed(() => this.$attachment().kind === 'doc');
  public readonly $lang = computed(() => previewLang(this.$attachment().name));
  public readonly $total = computed(() => previewPages(this.$attachment()));
  public readonly $pages = computed(() => range(this.$total()));
  public readonly $color = computed(() => fileKindColor(this.$attachment().kind));
  public readonly $zoom = signal(1);
  public readonly $current = signal(0);
  public readonly $thumbs = signal(true);
  public zoomBy(delta: number, limit: number): void {
    this.$zoom.update((zoom) =>
      delta < 0 ? Math.max(limit, +(zoom + delta).toFixed(2)) : Math.min(limit, +(zoom + delta).toFixed(2)),
    );
  }
  public go(index: number): void {
    const page = this._$pages()[index]?.nativeElement,
      scroller = this._$scroller()?.nativeElement;
    if (page && scroller) {
      scroller.scrollTo({
        top: scroller.scrollTop + page.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 6,
        behavior: 'smooth',
      });
    }
  }
  public onScroll(): void {
    const element = this._$scroller()?.nativeElement;
    if (!element) {
      return;
    }
    const middle = element.scrollTop + element.clientHeight / 3,
      scrollerTop = element.getBoundingClientRect().top;
    /* the last page whose top is above the reading line */
    const best = this._$pages().reduce(
      (activeIndex, elementRef, index) =>
        elementRef.nativeElement.getBoundingClientRect().top - scrollerTop + element.scrollTop <= middle
          ? index
          : activeIndex,
      0,
    );
    this.$current.set(best);
  }
  public fit(): void {
    const element = this._$scroller()?.nativeElement;
    if (element) {
      this.$zoom.set(Math.min(2, Math.max(0.5, (element.clientWidth - 60) / this.pageWidth)));
    }
  }
}
