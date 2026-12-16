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
  selector: 'app-date-picker',
  standalone: true,
  imports: [IconComponent, OutsideDirective, DateFieldComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './date-picker.component.html',
  styleUrl: './date-picker.component.scss',
})
export class DatePickerComponent {
  public readonly $anchor = input.required<HTMLElement>({ alias: 'anchor' });
  public readonly $range = input.required<DateRange>({ alias: 'range' });
  public readonly apply = output<DateRange>();
  public readonly closed = output<void>();
  public readonly presets = DATE_PRESETS;
  public r!: DOMRect;
  public vw = innerWidth;
  public readonly $cal = signal<'from' | 'to' | null>(null);
  public readonly $preset = signal('custom');
  public readonly $from = signal<string | null>(null);
  public readonly $to = signal<string | null>(null);
  public ngOnInit(): void {
    this.r = this.$anchor().getBoundingClientRect();
    const rg: any = this.$range();
    this.$preset.set(rg.preset === 'all' ? 'custom' : rg.preset);
    this.$from.set(rg.from);
    this.$to.set(rg.to);
  }
  public pick(p: string): void {
    this.$preset.set(p);
    const today = new Date();
    const back = (n: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (n - 1));
      return fmt(d);
    };
    if (p === '7d') {
      this.$from.set(back(7));
    } else if (p === '30d') {
      this.$from.set(back(30));
    } else if (p === '90d') {
      this.$from.set(back(90));
    } else if (p === 'year') {
      this.$from.set(back(365));
    }
    if (p !== 'custom') {
      this.$to.set(fmt(today));
    }
  }
}
