import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { DateFieldComponent } from './date-field.component';
import { DateRange } from '@core/types/chat.types';
import { DATE_PRESETS } from '@features/layout/consts/date-picker.consts';
const format = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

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
  public rect!: DOMRect;
  public viewportWidth = innerWidth;
  public readonly $openCalendar = signal<'from' | 'to' | null>(null);
  public readonly $preset = signal('custom');
  public readonly $from = signal<string | null>(null);
  public readonly $to = signal<string | null>(null);
  public ngOnInit(): void {
    this.rect = this.$anchor().getBoundingClientRect();
    const range: any = this.$range();
    this.$preset.set(range.preset === 'all' ? 'custom' : range.preset);
    this.$from.set(range.from);
    this.$to.set(range.to);
  }
  public pick(preset: string): void {
    this.$preset.set(preset);
    const today = new Date();
    const back = (days: number) => {
      const date = new Date(today);
      date.setDate(date.getDate() - (days - 1));
      return format(date);
    };
    if (preset === '7d') {
      this.$from.set(back(7));
    } else if (preset === '30d') {
      this.$from.set(back(30));
    } else if (preset === '90d') {
      this.$from.set(back(90));
    } else if (preset === 'year') {
      this.$from.set(back(365));
    }
    if (preset !== 'custom') {
      this.$to.set(format(today));
    }
    /* the From / To boxes show only for a custom range; the user opens a calendar from them */
    this.$openCalendar.set(null);
  }
}
