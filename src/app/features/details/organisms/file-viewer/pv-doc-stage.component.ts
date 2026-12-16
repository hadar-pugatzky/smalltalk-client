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
import { PvDocPageComponent } from './pv-doc-page.component';
import { pvLang, pvPages } from '@core/domain/file-content.util';
import { range } from '@core/domain/array.util';
import { fileKindColor } from '@core/domain/file-kinds.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

@Component({
  selector: 'app-pv-doc-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent, PvDocPageComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-doc-stage.component.scss',
  templateUrl: './pv-doc-stage.component.html',
})
export class PvDocStageComponent {
  public readonly $att = input.required<any>({ alias: 'att' });
  private _$sc = viewChild<ElementRef<HTMLElement>>('sc');
  private _$pgs = viewChildren<ElementRef<HTMLElement>>('pg');
  public readonly W = 600;
  public readonly H = 776;
  public round = Math.round;
  public readonly $word = computed(() => this.$att().kind === 'doc');
  public readonly $lang = computed(() => pvLang(this.$att().name));
  public readonly $total = computed(() => pvPages(this.$att()));
  public readonly $pages = computed(() => range(this.$total()));
  public readonly $color = computed(() => fileKindColor(this.$att().kind));
  public readonly $zoom = signal(1);
  public readonly $cur = signal(0);
  public readonly $thumbs = signal(true);
  public zoomBy(d: number, lim: number): void {
    this.$zoom.update((z) => (d < 0 ? Math.max(lim, +(z + d).toFixed(2)) : Math.min(lim, +(z + d).toFixed(2))));
  }
  public go(i: number): void {
    const el = this._$pgs()[i]?.nativeElement,
      s = this._$sc()?.nativeElement;
    if (el && s) {
      s.scrollTo({
        top: s.scrollTop + el.getBoundingClientRect().top - s.getBoundingClientRect().top - 6,
        behavior: 'smooth',
      });
    }
  }
  public onScroll(): void {
    const s = this._$sc()?.nativeElement;
    if (!s) {
      return;
    }
    const mid = s.scrollTop + s.clientHeight / 3,
      st = s.getBoundingClientRect().top;
    /* the last page whose top is above the reading line */
    const best = this._$pgs().reduce(
      (b, r, i) => (r.nativeElement.getBoundingClientRect().top - st + s.scrollTop <= mid ? i : b),
      0,
    );
    this.$cur.set(best);
  }
  public fit(): void {
    const s = this._$sc()?.nativeElement;
    if (s) {
      this.$zoom.set(Math.min(2, Math.max(0.5, (s.clientWidth - 60) / this.W)));
    }
  }
}
