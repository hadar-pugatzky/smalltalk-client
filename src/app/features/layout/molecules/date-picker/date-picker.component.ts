import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { DateFieldComponent } from './date-field.component';
import { DateRange } from '@core/types/corpus.types';
import { DATE_PRESETS } from '@features/layout/consts/date-picker.consts';
const fmt = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Molecule · date-range dropdown (presets + two calendars) */
@Component({
  selector: 'st-date-picker',
  standalone: true,
  imports: [IconComponent, OutsideDirective, DateFieldComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  template: ` <div
    class="dd dd-date"
    [style.top.px]="r.bottom + 6"
    [style.right.px]="vw - r.right"
    (stOutside)="closed.emit()"
  >
    <h5>טווח תאריכים</h5>
    <div class="preset-grid">
      @for (p of presets; track p.id) {
        <button
          class="preset"
          [class.on]="preset() === p.id"
          [style.grid-column]="p.id === 'custom' ? '1 / -1' : null"
          (click)="pick(p.id)"
        >
          {{ p.label }}
        </button>
      }
    </div>
    <div class="date-fields">
      <st-date-field
        label="מתאריך"
        side="r"
        [value]="from()"
        [from]="from()"
        [to]="to()"
        [max]="to()"
        [open]="cal() === 'from'"
        (toggle)="cal.set(cal() === 'from' ? null : 'from')"
        (pick)="from.set($event); preset.set('custom'); cal.set('to')"
      />
      <st-date-field
        label="עד תאריך"
        side="l"
        [value]="to()"
        [from]="from()"
        [to]="to()"
        [min]="from()"
        [open]="cal() === 'to'"
        (toggle)="cal.set(cal() === 'to' ? null : 'to')"
        (pick)="to.set($event); preset.set('custom'); cal.set(null)"
      />
    </div>
    <div class="dd-note">
      <span class="nic"
        ><svg
          st-icon
          name="info"
          [size]="16"
        ></svg></span
      ><span>שינוי התאריכים יטען מחדש את המשתמשים, הצ׳אטים וההודעות לפי הטווח שנבחר.</span>
    </div>
    <button
      class="dd-apply"
      (click)="apply.emit({ from: from(), to: to(), preset: preset() }); closed.emit()"
    >
      החל טווח
    </button>
  </div>`,
})
export class DatePickerComponent {
  readonly anchor = input.required<HTMLElement>();
  readonly range = input.required<DateRange>();
  readonly apply = output<DateRange>();
  readonly closed = output<void>();
  readonly presets = DATE_PRESETS;
  r!: DOMRect;
  vw = innerWidth;
  readonly cal = signal<'from' | 'to' | null>(null);
  readonly preset = signal('custom');
  readonly from = signal<string | null>(null);
  readonly to = signal<string | null>(null);
  ngOnInit(): void {
    this.r = this.anchor().getBoundingClientRect();
    const rg: any = this.range();
    this.preset.set(rg.preset === 'all' ? 'custom' : rg.preset);
    this.from.set(rg.from);
    this.to.set(rg.to);
  }
  pick(p: string): void {
    this.preset.set(p);
    const today = new Date();
    const back = (n: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (n - 1));
      return fmt(d);
    };
    if (p === '7d') this.from.set(back(7));
    else if (p === '30d') this.from.set(back(30));
    else if (p === '90d') this.from.set(back(90));
    else if (p === 'year') this.from.set(back(365));
    if (p !== 'custom') this.to.set(fmt(today));
  }
}
