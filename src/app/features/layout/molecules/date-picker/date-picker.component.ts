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
  templateUrl: './date-picker.component.html',
  styleUrl: './date-picker.component.scss',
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
