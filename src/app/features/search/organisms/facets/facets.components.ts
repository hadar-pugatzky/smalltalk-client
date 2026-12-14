import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ATT_BY, LIST_FACETS, fmtD, periodActive, presetPeriod } from '@core/domain/facets.util';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { Facet, FacetCtx } from '@core/domain/facets.types';

const setPeriod = (store: AppStore, ctx: FacetCtx, patch: any) =>
  store.dispatch({ type: 'SET_CXPERIOD', period: { ...ctx.per, ...patch } });

/** Molecule · active-filter pills */
@Component({
  selector: 'st-facet-tags',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @for (c of LIST; track c.id) {
      @for (v of ctx().filters[c.id] || []; track v) {
        <span
          class="fr-tag"
          (click)="$event.stopPropagation(); store.dispatch({ type: 'TOGGLE_CXF', cat: c.id, value: v })"
          >{{ c.label_for(v)
          }}<svg
            st-icon
            name="close"
            [size]="11"
          ></svg
        ></span>
      }
    }
    @if (periodOn()) {
      <span
        class="fr-tag"
        (click)="$event.stopPropagation(); clearPeriod()"
        >{{ ctx().per.from ? fmtD(ctx().per.from) : '…' }} – {{ ctx().per.to ? fmtD(ctx().per.to) : '…'
        }}<svg
          st-icon
          name="close"
          [size]="11"
        ></svg
      ></span>
    }`,
})
export class FacetTagsComponent {
  readonly store = inject(AppStore);
  readonly ctx = input.required<FacetCtx>();
  readonly LIST = LIST_FACETS;
  fmtD = fmtD;
  readonly periodOn = computed(() => periodActive(this.ctx().per));
  clearPeriod(): void {
    setPeriod(this.store, this.ctx(), { from: '', to: '' });
  }
}

/** Atom · OR / AND switch for a multi-pick category */
@Component({
  selector: 'st-mode-seg',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `<div class="fr-mode">
    @for (m of MODES; track m[0]) {
      <button
        [class.on]="modes()[cat()] === m[0]"
        [title]="m[0] === 'or' ? 'אחת מהאפשרויות' : 'צ׳אטים שבהם כל האפשרויות מופיעות'"
        (click)="store.dispatch({ type: 'SET_CXMODE', cat: cat(), mode: m[0] })"
      >
        {{ m[1] }}
      </button>
    }
  </div>`,
})
export class ModeSegComponent {
  readonly store = inject(AppStore);
  readonly cat = input.required<string>();
  readonly modes = input.required<any>();
  readonly MODES = [
    ['or', 'או'],
    ['and', 'וגם'],
  ];
}

/** Molecule · one facet category (header + its control) */
@Component({
  selector: 'st-facet-cat',
  standalone: true,
  imports: [IconComponent, AvatarComponent, FormsModule, ModeSegComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let c = cat();
    <div class="fr-cat">
      @if (!bare()) {
        <div class="fr-cat-h">
          <svg
            st-icon
            [name]="c.icon"
            [size]="13"
          ></svg
          ><span class="fr-cl">{{ c.label }}</span
          ><span class="fr-cnt">{{ entries().length }}</span>
          @if (picked().length > 1) {
            <st-mode-seg
              [cat]="c.id"
              [modes]="ctx().modes"
            />
          }
        </div>
      }
      @if (bare() && picked().length > 1) {
        <div class="fr-cat-h">
          <span class="fr-cl">{{ picked().length }} נבחרו</span
          ><st-mode-seg
            [cat]="c.id"
            [modes]="ctx().modes"
          />
        </div>
      }

      @if (c.ui === 'people') {
        <div class="fr-pw">
          @if (entries().length > 2) {
            <div class="fr-srch">
              <svg
                st-icon
                name="search"
                [size]="14"
              ></svg>
              <input
                [ngModel]="look()"
                (ngModelChange)="look.set($event)"
                [placeholder]="c.id === 'sender' ? 'חיפוש שם שולח…' : 'חיפוש צ׳אט או קבוצה…'"
              />
              @if (look()) {
                <button
                  class="fr-sx"
                  (click)="look.set('')"
                >
                  <svg
                    st-icon
                    name="close"
                    [size]="13"
                  ></svg>
                </button>
              }
            </div>
          }
          <div class="fr-people scroll">
            @if (!peopleRows().length) {
              <div class="fr-pempty">אין התאמה ל״{{ look() }}״</div>
            }
            @for (e of peopleRows(); track e.id) {
              @let on = picked().includes(e.id);
              <button
                class="fr-p"
                [class.on]="on"
                [class.zero]="e.n === 0 && !on"
                (click)="toggle(e.id)"
              >
                <span
                  class="fr-chk"
                  [class.on]="on"
                >
                  @if (on) {
                    <svg
                      st-icon
                      name="check"
                      [size]="12"
                    ></svg>
                  }
                </span>
                <div
                  st-avatar
                  [name]="c.label_for(e.id)"
                  [letter]="c.letter_for ? c.letter_for(e.id) : null"
                  [color]="c.color_for?.(e.id)"
                  [size]="28"
                ></div>
                <span class="fr-p-b"
                  ><span class="fr-p-n">{{ c.label_for(e.id) }}</span
                  ><span class="fr-p-s">{{ c.sub_for?.(e.id) }}</span></span
                >
                <span class="fr-bar-w"><i [style.width]="barW(e.n) + '%'"></i></span>
                <span class="fr-cn">{{ e.n }}</span>
              </button>
            }
          </div>
        </div>
      }
      @if (c.ui === 'terms') {
        <div class="fr-terms">
          @for (e of entries(); track e.id) {
            @let on = picked().includes(e.id);
            <button
              [class]="'fr-term term-' + (termIx(e.id) % 6)"
              [class.on]="on"
              [class.zero]="e.n === 0 && !on"
              (click)="toggle(e.id)"
            >
              <span class="fr-term-w">{{ e.id }}</span><span class="fr-term-n">{{ e.n }}</span>
            </button>
          }
        </div>
      }
      @if (c.ui === 'tiles') {
        <div class="fr-tiles">
          @for (e of entries(); track e.id) {
            @let on = picked().includes(e.id);
            <button
              class="fr-tile"
              [class.on]="on"
              [class.zero]="e.n === 0 && !on"
              (click)="toggle(e.id)"
            >
              <svg
                st-icon
                [name]="att(e.id).icon"
                [size]="18"
              ></svg
              ><span class="fr-tl">{{ att(e.id).label }}</span
              ><span class="fr-tn">{{ e.n }}</span>
            </button>
          }
        </div>
      }
    </div>`,
})
export class FacetCatComponent {
  readonly store = inject(AppStore);
  readonly cat = input.required<Facet>();
  readonly ctx = input.required<FacetCtx>();
  readonly terms = input<string[]>([]);
  readonly bare = input(false);
  readonly look = signal('');
  readonly picked = computed<string[]>(() => this.ctx().filters[this.cat().id] || []);
  readonly entries = computed<any[]>(() => this.ctx().counts[this.cat().id] || []);
  readonly peopleRows = computed(() => {
    const t = this.look().trim().toLowerCase(),
      c = this.cat();
    return t
      ? this.entries().filter((e) => (c.label_for(e.id) + ' ' + (c.sub_for?.(e.id) || '')).toLowerCase().includes(t))
      : this.entries();
  });
  private top = computed(() => Math.max(1, this.entries().length ? this.entries()[0].n : 1));
  barW = (n: number) => Math.max(4, Math.round((100 * n) / this.top()));
  termIx = (id: string) => {
    const i = this.terms().indexOf(id);
    return i < 0 ? 0 : i;
  };
  att = (id: string) => ATT_BY[id] || { icon: 'file', label: id };
  toggle(v: string): void {
    this.store.dispatch({ type: 'TOGGLE_CXF', cat: this.cat().id, value: v });
  }
}

/** Molecule · period range + presets */
@Component({
  selector: 'st-period-cat',
  standalone: true,
  imports: [IconComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let c = ctx();
    <div class="fr-cat">
      @if (!bare()) {
        <div class="fr-cat-h">
          <svg
            st-icon
            name="calendar"
            [size]="13"
          ></svg
          ><span class="fr-cl">תקופה</span>
          <span class="fr-cnt">{{ c.pc.min ? fmtD(c.pc.min) + ' – ' + fmtD(c.pc.max) : 'אין נתונים' }}</span>
          @if (on()) {
            <button
              class="fr-mini"
              (click)="set({ from: '', to: '' })"
            >
              <svg
                st-icon
                name="close"
                [size]="11"
              ></svg>
              הסר
            </button>
          }
        </div>
      }
      <div class="fr-range">
        <label
          ><span>מתאריך</span
          ><input
            type="date"
            [ngModel]="c.per.from"
            [min]="c.pc.min || ''"
            [max]="c.pc.max || ''"
            (ngModelChange)="set({ from: $event })"
        /></label>
        <label
          ><span>עד תאריך</span
          ><input
            type="date"
            [ngModel]="c.per.to"
            [min]="c.pc.min || ''"
            [max]="c.pc.max || ''"
            (ngModelChange)="set({ to: $event })"
        /></label>
      </div>
      <div class="fr-presets">
        <button (click)="preset(1)">היום</button><button (click)="preset(3)">3 ימים</button
        ><button (click)="preset(7)">7 ימים</button>
        <button (click)="set({ from: c.pc.min, to: c.pc.max })">כל הטווח</button>
      </div>
    </div>`,
})
export class PeriodCatComponent {
  readonly store = inject(AppStore);
  readonly ctx = input.required<FacetCtx>();
  readonly bare = input(false);
  fmtD = fmtD;
  readonly on = computed(() => periodActive(this.ctx().per));
  set(patch: any): void {
    setPeriod(this.store, this.ctx(), patch);
  }
  preset(n: number): void {
    this.store.dispatch({ type: 'SET_CXPERIOD', period: presetPeriod(n) });
  }
}

/** Organism · all facets stacked */
@Component({
  selector: 'st-facet-stack',
  standalone: true,
  imports: [FacetCatComponent, PeriodCatComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `@for (c of ctx().cats; track c.id) {
      <st-facet-cat
        [cat]="c"
        [ctx]="ctx()"
        [terms]="terms()"
      />
    }
    <st-period-cat [ctx]="ctx()" />`,
})
export class FacetStackComponent {
  readonly ctx = input.required<FacetCtx>();
  readonly terms = input<string[]>([]);
}
