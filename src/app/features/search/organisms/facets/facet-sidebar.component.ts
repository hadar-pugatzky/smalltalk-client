import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output } from '@angular/core';
import { emptyFilters, emptyModes, facetCtx } from '@core/domain/facets.util';
import { skelFollow } from '@core/ui-state/skeleton-clock.util';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkelFacetsComponent } from '@shared/molecules/skeletons/skeletons.component';
import { FacetStackComponent } from './facets.components';
import { SK_MS } from '@core/consts/skeleton-clock.consts';
import { PDV_TITLES, RAIL_CLS } from '@features/search/consts/facets.consts';

/** Organism · results-filter sidebar column */
@Component({
  selector: 'st-facet-sidebar',
  standalone: true,
  imports: [IconComponent, SkelComponent, SkelFacetsComponent, FacetStackComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let c = ctx();
    <aside class="frs">
      <div class="frs-h">
        <svg
          st-icon
          name="filter"
          [size]="15"
        ></svg
        ><span class="frs-t">סינון תוצאות</span>
        @if (c.nActive > 0) {
          <span class="fr-n">{{ c.nActive }}</span>
        }
        <div style="flex:1"></div>
      </div>
      <div class="frs-sum">
        @if (loading()) {
          <span
            st-skel
            [w]="140"
            [h]="11"
          ></span>
        } @else {
          <b>{{ c.nShown }}</b> מתוך {{ results().length }} הודעות
        }
        @if (c.nActive > 0) {
          <button
            class="fr-clear"
            (click)="store.dispatch({ type: 'CLEAR_CXF' })"
          >
            <svg
              st-icon
              name="reset"
              [size]="12"
            ></svg>
            נקה
          </button>
        }
      </div>
      <div class="frs-body scroll">
        @if (loading()) {
          <st-skel-facets />
        } @else {
          <st-facet-stack
            [ctx]="c"
            [terms]="terms()"
          />
        }
      </div>
      <div class="frs-foot">
        <button
          class="fr-done"
          (click)="apply.emit()"
          [disabled]="loading()"
        >
          @if (loading()) {
            טוען סינונים…
          } @else {
            <svg
              st-icon
              name="filter"
              [size]="13"
            ></svg>
            הפעל סינון · {{ c.nShown }} תוצאות
          }
        </button>
      </div>
    </aside>`,
})
export class FacetSidebarComponent {
  readonly store = inject(AppStore);
  readonly apply = output<void>();
  readonly terms = computed<string[]>(() => this.store.st().cxRan?.terms || []);
  readonly results = computed<any[]>(() => this.store.st().cxRan?.results || []);
  readonly ctx = computed(() => {
    const s = this.store.st();
    return facetCtx(this.results(), s.cxFilters || emptyFilters(), s.cxModes || emptyModes(), this.terms());
  });
  loading = () => skelFollow('cx', SK_MS.cx);
}

/** Atom · collapsed rail for a pane (always mounted, hidden when the pane is open) */
@Component({
  selector: 'st-pane-rail',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `<button
    [class]="cls()"
    (click)="pick.emit()"
    [title]="'הצג ' + label()"
    [style.display]="hidden() ? 'none' : 'flex'"
    style="flex:1 1 auto;width:auto;min-width:0"
  >
    <svg
      st-icon
      [name]="icon()"
      [size]="17"
    ></svg>
    @if (n() > 0) {
      <span class="fr-n">{{ n() }}</span>
    }
    <span [class]="cls() + '-t'">{{ label() }}</span>
  </button>`,
})
export class PaneRailComponent {
  readonly kind = input('res');
  readonly n = input(0);
  readonly label = input('');
  readonly icon = input('panel');
  readonly hidden = input(false);
  readonly pick = output<void>();
  readonly cls = computed(() => RAIL_CLS[this.kind()] || 'cxr-rail');
}

/** Atom · edge strip per pane: click toggles, drag toward the pane collapses, drag away resizes */
@Component({
  selector: 'st-pane-divider',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  host: { style: 'display:contents' },
  template: `<button
    [class]="'pdv pdv-' + side() + (open() ? '' : ' shut')"
    [tabIndex]="on() ? 0 : -1"
    (pointerdown)="down($event)"
    (pointermove)="move($event)"
    (pointerup)="up()"
    (pointercancel)="up()"
    (click)="$event.detail === 0 && toggle()"
    [style.flex]="'0 0 ' + (on() ? 14 : 0) + 'px'"
    [style.width.px]="on() ? 14 : 0"
    [style.opacity]="on() ? 1 : 0"
    [style.pointer-events]="on() ? 'auto' : 'none'"
    [title]="(open() ? titles[side()] || 'צמצם' : 'הרחב') + ' · לחיצה או גרירה'"
  >
    <span class="pdv-grip"></span
    ><span class="pdv-ch"
      ><svg
        st-icon
        name="chevright"
        [size]="14"
      ></svg
    ></span>
  </button>`,
})
export class PaneDividerComponent {
  readonly side = input('res');
  readonly open = input(false);
  readonly always = input(false);
  readonly minW = input(42);
  readonly maxW = input(560);
  readonly closed = output<void>();
  readonly opened = output<void>();
  readonly resized = output<number>();
  readonly titles = PDV_TITLES;
  readonly on = computed(() => this.open() || this.always());
  private d: any = null;
  private host = inject(ElementRef);
  toggle(): void {
    if (this.open()) this.closed.emit();
    else this.opened.emit();
  }
  private setW(el: HTMLElement, w: number) {
    el.style.flexBasis = w + 'px';
    el.style.width = w + 'px';
  }
  down(e: PointerEvent): void {
    if (e.button !== 0) return;
    const btn = e.currentTarget as HTMLElement;
    // the pane is the previous element sibling of the divider (host uses display:contents)
    let tgt = btn.previousElementSibling as HTMLElement | null;
    if (!tgt) {
      const h = this.host.nativeElement as HTMLElement;
      tgt = h.previousElementSibling as HTMLElement | null;
      while (tgt && getComputedStyle(tgt).display === 'contents') tgt = tgt.lastElementChild as HTMLElement | null;
    }
    if (!tgt) return;
    const par = (this.host.nativeElement as HTMLElement).parentElement,
      zone = par && par.classList.contains('fr-zone') ? par : null;
    const tr = tgt.getBoundingClientRect(),
      br = btn.getBoundingClientRect();
    this.d = {
      x: e.clientX,
      moved: false,
      btn,
      tgt,
      zone,
      w0: tr.width,
      z0: zone ? zone.getBoundingClientRect().width : 0,
      sign: tr.left + tr.width / 2 > br.left + br.width / 2 ? 1 : -1,
      sv: [tgt.style.cssText, zone ? zone.style.cssText : ''],
      w: tr.width,
      arm: false,
    };
    btn.setPointerCapture(e.pointerId);
  }
  move(e: PointerEvent): void {
    const d = this.d;
    if (!d) return;
    const dx = (e.clientX - d.x) * d.sign;
    if (!d.moved) {
      if (Math.abs(dx) < 4) return;
      d.moved = true;
      document.body.classList.add('pdv-dragging');
    }
    const w = Math.max(this.minW(), Math.min(this.maxW(), d.w0 - dx));
    d.w = w;
    this.setW(d.tgt, w);
    if (d.zone) this.setW(d.zone, d.z0 - (d.w0 - w));
    const cut = this.minW() + 110,
      arm = this.open() ? w < cut : w >= cut;
    d.btn.classList.toggle('arm', arm);
    d.arm = arm;
  }
  up(): void {
    const d = this.d;
    this.d = null;
    if (!d) return;
    d.btn.classList.remove('arm');
    if (!d.moved) {
      this.toggle();
      return;
    }
    const open = this.open(),
      keep = open ? !d.arm : d.arm;
    if (!keep) document.body.classList.remove('pdv-dragging');
    d.tgt.style.cssText = d.sv[0];
    if (d.zone) d.zone.style.cssText = d.sv[1];
    if (keep) {
      this.resized.emit(Math.round(d.w));
      if (!open) this.toggle();
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('pdv-dragging')));
    } else if (open) this.toggle();
  }
}
