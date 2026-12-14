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
  selector: 'st-date-field',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './date-field.component.scss',
  templateUrl: './date-field.component.html',
})
export class DateFieldComponent {
  readonly label = input('');
  readonly side = input<'r' | 'l'>('r');
  readonly value = input<string | null>(null);
  readonly from = input<string | null>(null);
  readonly to = input<string | null>(null);
  readonly min = input<string | null>(null);
  readonly max = input<string | null>(null);
  readonly open = input(false);
  readonly toggle = output<void>();
  readonly pick = output<string>();

  readonly mon = HE_MON;
  readonly wd = HE_WD;
  readonly today = todayISO();
  readonly ty = +this.today.slice(0, 4);
  readonly tm = +this.today.slice(5, 7) - 1;
  readonly view = signal({ y: this.ty, m: this.tm });
  readonly mode = signal<'d' | 'm' | 'y'>('d');
  constructor() {
    effect(() => {
      if (this.open()) {
        const b = this.value() || todayISO();
        this.view.set({ y: +b.slice(0, 4), m: +b.slice(5, 7) - 1 });
        this.mode.set('d');
      }
    });
  }
  readonly vParts = computed(() => (this.value() || '').split('-'));
  readonly y0 = computed(() => this.ty - 11 - Math.floor((this.ty - this.view().y) / 12) * 12);
  readonly years = computed(() => Array.from({ length: 12 }, (_, i) => this.y0() + i));
  readonly cells = computed(() => {
    const v = this.view(),
      first = new Date(v.y, v.m, 1).getDay(),
      n = new Date(v.y, v.m + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)] as (number | null)[];
  });
  readonly nextDis = computed(() => {
    const v = this.view(),
      m = this.mode();
    return m === 'd'
      ? isoYMD(v.y, v.m, new Date(v.y, v.m + 1, 0).getDate()) >= this.today
      : m === 'm'
        ? v.y >= this.ty
        : this.y0() + 11 >= this.ty;
  });
  min2 = Math.min;
  iso = (d: number) => isoYMD(this.view().y, this.view().m, d);
  monOff = (y: number, m: number) =>
    isoYMD(y, m, 1) > this.today ||
    (!!this.max() && isoYMD(y, m, 1) > this.max()!) ||
    (!!this.min() && isoYMD(y, m, new Date(y, m + 1, 0).getDate()) < this.min()!);
  yrOff = (y: number) =>
    y > this.ty || (!!this.max() && `${y}-01-01` > this.max()!) || (!!this.min() && `${y}-12-31` < this.min()!);
  dayOff = (d: number) => {
    const iso = this.iso(d);
    return (!!this.min() && iso < this.min()!) || (!!this.max() && iso > this.max()!);
  };
  dayCls(d: number): string {
    const iso = this.iso(d),
      f = this.from(),
      t = this.to();
    return [
      'cal-d',
      iso === this.value() && 'sel',
      f && t && iso >= f && iso <= t && 'in',
      iso === f && 'rs',
      iso === t && 're',
      iso === this.today && 'tdy',
    ]
      .filter(Boolean)
      .join(' ');
  }
  step(d: number): void {
    this.view.update((v) => {
      const m = v.m + d;
      return { y: v.y + Math.floor(m / 12), m: (m + 12) % 12 };
    });
  }
  navPrev(): void {
    const m = this.mode();
    if (m === 'd') this.step(-1);
    else this.view.update((v) => ({ ...v, y: v.y - (m === 'm' ? 1 : 12) }));
  }
  navNext(): void {
    const m = this.mode();
    if (m === 'd') this.step(1);
    else this.view.update((v) => ({ ...v, y: Math.min(this.ty, v.y + (m === 'm' ? 1 : 12)) }));
  }
  pickToday(): void {
    const t = this.today;
    if ((!this.min() || t >= this.min()!) && (!this.max() || t <= this.max()!)) this.pick.emit(t);
  }
}
