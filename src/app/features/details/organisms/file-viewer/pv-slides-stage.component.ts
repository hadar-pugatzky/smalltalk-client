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
import { range } from '@core/domain/array.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

@Component({
  selector: 'app-pv-slides-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent, PvSlideComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-slides-stage.component.scss',
  templateUrl: './pv-slides-stage.component.html',
})
export class PvSlidesStageComponent implements AfterViewInit, OnDestroy {
  public readonly $att = input.required<any>({ alias: 'att' });
  private _$main = viewChild<ElementRef<HTMLElement>>('main');
  public readonly pptColor = fileKindColor('ppt');
  public readonly $lang = computed(() => pvLang(this.$att().name));
  public readonly $total = computed(() => this.$att().pages || 10);
  public readonly $slides = computed(() => range(this.$total()));
  public readonly $cur = signal(0);
  public readonly $sc = signal(0.8);
  private _ro: ResizeObserver | null = null;
  public ngAfterViewInit(): void {
    const el = this._$main()?.nativeElement;
    if (!el) {
      return;
    }
    this._ro = new ResizeObserver(() =>
      this.$sc.set(Math.max(0.2, Math.min(el.clientWidth / 800, el.clientHeight / 450))),
    );
    this._ro.observe(el);
  }
  public ngOnDestroy(): void {
    this._ro?.disconnect();
  }
}
