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
import { range } from './viewer-stages.util';
import { fileKindColor } from '@core/domain/file-kinds.util';

@Component({
  selector: 'st-pv-doc-stage',
  standalone: true,
  imports: [IconComponent, PvDocPageComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-doc-stage.component.scss',
  templateUrl: './pv-doc-stage.component.html',
})
export class PvDocStageComponent {
  readonly att = input.required<any>();
  private sc = viewChild<ElementRef<HTMLElement>>('sc');
  private pgs = viewChildren<ElementRef<HTMLElement>>('pg');
  readonly W = 600;
  readonly H = 776;
  round = Math.round;
  readonly word = computed(() => this.att().kind === 'doc');
  readonly lang = computed(() => pvLang(this.att().name));
  readonly total = computed(() => pvPages(this.att()));
  readonly pages = computed(() => range(this.total()));
  readonly color = computed(() => fileKindColor(this.att().kind));
  readonly zoom = signal(1);
  readonly cur = signal(0);
  readonly thumbs = signal(true);
  zoomBy(d: number, lim: number): void {
    this.zoom.update((z) => (d < 0 ? Math.max(lim, +(z + d).toFixed(2)) : Math.min(lim, +(z + d).toFixed(2))));
  }
  go(i: number): void {
    const el = this.pgs()[i]?.nativeElement,
      s = this.sc()?.nativeElement;
    if (el && s)
      s.scrollTo({
        top: s.scrollTop + el.getBoundingClientRect().top - s.getBoundingClientRect().top - 6,
        behavior: 'smooth',
      });
  }
  onScroll(): void {
    const s = this.sc()?.nativeElement;
    if (!s) return;
    const mid = s.scrollTop + s.clientHeight / 3,
      st = s.getBoundingClientRect().top;
    let best = 0;
    this.pgs().forEach((r, i) => {
      if (r.nativeElement.getBoundingClientRect().top - st + s.scrollTop <= mid) best = i;
    });
    this.cur.set(best);
  }
  fit(): void {
    const s = this.sc()?.nativeElement;
    if (s) this.zoom.set(Math.min(2, Math.max(0.5, (s.clientWidth - 60) / this.W)));
  }
}
