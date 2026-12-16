import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { CapWordsComponent } from './cap-words.component';
import { Caps } from '@core/domain/capsules.util';

/** Molecule · capsule chip (click → its words) */
@Component({
  selector: 'app-cap-chip',
  standalone: true,
  imports: [IconComponent, CapWordsComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './cap-chip.component.scss',
  templateUrl: './cap-chip.component.html',
})
export class CapChipComponent {
  public readonly $id = input.required<string>({ alias: 'id' });
  public readonly $size = input('', { alias: 'size' });
  public readonly $removable = input(false, { alias: 'removable', transform: (v: any) => v === '' || !!v });
  public readonly remove = output<void>();
  public readonly $open = signal(false);
  public readonly $cap = computed(() => Caps.get(this.$id()));
}
