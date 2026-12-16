import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { HE_MON, HE_WD } from '@features/layout/consts/date-picker.consts';
const p2d = (n: number) => String(n).padStart(2, '0');
export const isoYMD = (y: number, m: number, d: number) => `${y}-${p2d(m + 1)}-${p2d(d)}`;
export const todayISO = () => {
  const t = new Date();
  return isoYMD(t.getFullYear(), t.getMonth(), t.getDate());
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
  public readonly $side = input<'r' | 'l'>('r', { alias: 'side' });
  public readonly $value = input<string | null>(null, { alias: 'value' });
  public readonly $from = input<string | null>(null, { alias: 'from' });
  public readonly $to = input<string | null>(null, { alias: 'to' });
  public readonly $min = input<string | null>(null, { alias: 'min' });
  public readonly $max = input<string | null>(null, { alias: 'max' });
  public readonly $open = input(false, { alias: 'open' });
  public readonly toggle = output<void>();
  public readonly pick = output<string>();

  public readonly mon = HE_MON;
  public readonly wd = HE_WD;
  public readonly today = todayISO();
  public readonly ty = +this.today.slice(0, 4);
  public readonly tm = +this.today.slice(5, 7) - 1;
  public readonly $view = signal({ y: this.ty, m: this.tm });
  public readonly $mode = signal<'d' | 'm' | 'y'>('d');
  constructor() {
    effect(() => {
      if (this.$open()) {
        const b = this.$value() || todayISO();
        this.$view.set({ y: +b.slice(0, 4), m: +b.slice(5, 7) - 1 });
        this.$mode.set('d');
      }
    });
  }
  public readonly $vParts = computed(() => (this.$value() || '').split('-'));
  public readonly $y0 = computed(() => this.ty - 11 - Math.floor((this.ty - this.$view().y) / 12) * 12);
  public readonly $years = computed(() => Array.from({ length: 12 }, (_, i) => this.$y0() + i));
  public readonly $cells = computed(() => {
    const v = this.$view(),
      first = new Date(v.y, v.m, 1).getDay(),
      n = new Date(v.y, v.m + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)] as (number | null)[];
  });
  public readonly $nextDis = computed(() => {
    const v = this.$view(),
      m = this.$mode();
    return m === 'd'
      ? isoYMD(v.y, v.m, new Date(v.y, v.m + 1, 0).getDate()) >= this.today
      : m === 'm'
        ? v.y >= this.ty
        : this.$y0() + 11 >= this.ty;
  });
  public min2 = Math.min;
  public iso = (d: number) => isoYMD(this.$view().y, this.$view().m, d);
  public monOff = (y: number, m: number) =>
    isoYMD(y, m, 1) > this.today ||
    (!!this.$max() && isoYMD(y, m, 1) > this.$max()!) ||
    (!!this.$min() && isoYMD(y, m, new Date(y, m + 1, 0).getDate()) < this.$min()!);
  public yrOff = (y: number) =>
    y > this.ty || (!!this.$max() && `${y}-01-01` > this.$max()!) || (!!this.$min() && `${y}-12-31` < this.$min()!);
  public dayOff = (d: number) => {
    const iso = this.iso(d);
    return (!!this.$min() && iso < this.$min()!) || (!!this.$max() && iso > this.$max()!);
  };
  public dayCls(d: number): string {
    const iso = this.iso(d),
      f = this.$from(),
      t = this.$to();
    return [
      'cal-d',
      iso === this.$value() && 'sel',
      f && t && iso >= f && iso <= t && 'in',
      iso === f && 'rs',
      iso === t && 're',
      iso === this.today && 'tdy',
    ]
      .filter(Boolean)
      .join(' ');
  }
  public step(d: number): void {
    this.$view.update((v) => {
      const m = v.m + d;
      return { y: v.y + Math.floor(m / 12), m: (m + 12) % 12 };
    });
  }
  public navPrev(): void {
    const m = this.$mode();
    if (m === 'd') {
      this.step(-1);
    } else {
      this.$view.update((v) => ({ ...v, y: v.y - (m === 'm' ? 1 : 12) }));
    }
  }
  public navNext(): void {
    const m = this.$mode();
    if (m === 'd') {
      this.step(1);
    } else {
      this.$view.update((v) => ({ ...v, y: Math.min(this.ty, v.y + (m === 'm' ? 1 : 12)) }));
    }
  }
  public pickToday(): void {
    const t = this.today;
    if ((!this.$min() || t >= this.$min()!) && (!this.$max() || t <= this.$max()!)) {
      this.pick.emit(t);
    }
  }
}
