import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { HE_MONTH, HE_WEEKDAY } from '@features/layout/consts/date-picker.consts';
const padTwoDigits = (value: number) => String(value).padStart(2, '0');
export const isoDate = (year: number, month: number, day: number) =>
  `${year}-${padTwoDigits(month + 1)}-${padTwoDigits(day)}`;
export const todayIso = () => {
  const date = new Date();
  return isoDate(date.getFullYear(), date.getMonth(), date.getDate());
};

/** Molecule · date field with a day / month / year calendar */
@Component({
  selector: 'app-date-field',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './date-field.component.scss',
  templateUrl: './date-field.component.html',
})
export class DateFieldComponent {
  public readonly $label = input('', { alias: 'label' });
  public readonly $side = input<'right' | 'left'>('right', { alias: 'side' });
  public readonly $value = input<string | null>(null, { alias: 'value' });
  public readonly $from = input<string | null>(null, { alias: 'from' });
  public readonly $to = input<string | null>(null, { alias: 'to' });
  public readonly $min = input<string | null>(null, { alias: 'min' });
  public readonly $max = input<string | null>(null, { alias: 'max' });
  public readonly $open = input(false, { alias: 'open' });
  public readonly toggle = output<void>();
  public readonly pick = output<string>();

  public readonly month = HE_MONTH;
  public readonly weekday = HE_WEEKDAY;
  public readonly today = todayIso();
  public readonly todayYear = +this.today.slice(0, 4);
  public readonly time = +this.today.slice(5, 7) - 1;
  public readonly $view = signal({ y: this.todayYear, m: this.time });
  public readonly $mode = signal<'d' | 'm' | 'y'>('d');
  constructor() {
    effect(() => {
      if (this.$open()) {
        const base = this.$value() || todayIso();
        this.$view.set({ y: +base.slice(0, 4), m: +base.slice(5, 7) - 1 });
        this.$mode.set('d');
      }
    });
  }
  public readonly $valueParts = computed(() => (this.$value() || '').split('-'));
  public readonly $startYear = computed(
    () => this.todayYear - 11 - Math.floor((this.todayYear - this.$view().y) / 12) * 12,
  );
  public readonly $years = computed(() => Array.from({ length: 12 }, (_, index) => this.$startYear() + index));
  public readonly $cells = computed(() => {
    const view = this.$view(),
      first = new Date(view.y, view.m, 1).getDay(),
      daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)] as (
      number | null
    )[];
  });
  public readonly $nextDisabled = computed(() => {
    const view = this.$view(),
      mode = this.$mode();
    return mode === 'd'
      ? isoDate(view.y, view.m, new Date(view.y, view.m + 1, 0).getDate()) >= this.today
      : mode === 'm'
        ? view.y >= this.todayYear
        : this.$startYear() + 11 >= this.todayYear;
  });
  public mathMin = Math.min;
  public iso = (day: number) => isoDate(this.$view().y, this.$view().m, day);
  public monthOff = (year: number, month: number) =>
    isoDate(year, month, 1) > this.today ||
    (!!this.$max() && isoDate(year, month, 1) > this.$max()!) ||
    (!!this.$min() && isoDate(year, month, new Date(year, month + 1, 0).getDate()) < this.$min()!);
  public yearOff = (year: number) =>
    year > this.todayYear ||
    (!!this.$max() && `${year}-01-01` > this.$max()!) ||
    (!!this.$min() && `${year}-12-31` < this.$min()!);
  public dayOff = (day: number) => {
    const iso = this.iso(day);
    return (!!this.$min() && iso < this.$min()!) || (!!this.$max() && iso > this.$max()!);
  };
  public dayClasses(day: number): string {
    const iso = this.iso(day),
      from = this.$from(),
      to = this.$to();
    return [
      'calendar-day',
      iso === this.$value() && 'sel',
      from && to && iso >= from && iso <= to && 'in',
      iso === from && 'range-start',
      iso === to && 'range-end',
      iso === this.today && 'tdy',
    ]
      .filter(Boolean)
      .join(' ');
  }
  public step(delta: number): void {
    this.$view.update((view) => {
      const month = view.m + delta;
      return { y: view.y + Math.floor(month / 12), m: (month + 12) % 12 };
    });
  }
  public navigationPrevious(): void {
    const mode = this.$mode();
    if (mode === 'd') {
      this.step(-1);
    } else {
      this.$view.update((view) => ({ ...view, y: view.y - (mode === 'm' ? 1 : 12) }));
    }
  }
  public navigationNext(): void {
    const mode = this.$mode();
    if (mode === 'd') {
      this.step(1);
    } else {
      this.$view.update((view) => ({ ...view, y: Math.min(this.todayYear, view.y + (mode === 'm' ? 1 : 12)) }));
    }
  }
  public pickToday(): void {
    const today = this.today;
    if ((!this.$min() || today >= this.$min()!) && (!this.$max() || today <= this.$max()!)) {
      this.pick.emit(today);
    }
  }
}
