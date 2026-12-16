import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';

/** Molecule · per-column sort menu */
@Component({
  selector: 'app-queue-sort',
  host: { '(keydown.escape)': '$open.set(false)' },
  standalone: true,
  imports: [IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './queue-sort.component.scss',
  templateUrl: './queue-sort.component.html',
})
export class QueueSortComponent {
  public readonly $value = input('new', { alias: 'value' });
  public readonly $grouped = input(true, { alias: 'grouped' });
  public readonly set = output<string>();
  public readonly $open = signal(false);
  public readonly $options = computed(() => [
    ['new', 'נכנס אחרון', 'החדש ביותר למעלה'],
    ['old', 'נכנס ראשון', 'הוותיק ביותר למעלה'],
    ['sender', this.$grouped() ? 'לפי צ׳אט' : 'לפי שולח', 'סדר א׳–ב׳'],
  ]);
  public readonly $current = computed(
    () => this.$options().find((option) => option[0] === this.$value()) || this.$options()[0],
  );
}
