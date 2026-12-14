import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';

/** Molecule · per-column sort menu */
@Component({
  selector: 'st-qsort',
  standalone: true,
  imports: [IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './qsort.component.scss',
  templateUrl: './qsort.component.html',
})
export class QSortComponent {
  readonly v = input('new');
  readonly grouped = input(true);
  readonly set = output<string>();
  readonly o = signal(false);
  readonly opts = computed(() => [
    ['new', 'נכנס אחרון', 'החדש ביותר למעלה'],
    ['old', 'נכנס ראשון', 'הוותיק ביותר למעלה'],
    ['sender', this.grouped() ? 'לפי צ׳אט' : 'לפי שולח', 'סדר א׳–ב׳'],
  ]);
  readonly cur = computed(() => this.opts().find((x) => x[0] === this.v()) || this.opts()[0]);
}
