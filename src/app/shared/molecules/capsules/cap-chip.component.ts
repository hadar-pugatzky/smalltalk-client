import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { CapWordsComponent } from './cap-words.component';
import { Caps } from '@core/domain/capsules.util';

/** Molecule · capsule chip (click → its words) */
@Component({
  selector: 'st-cap-chip',
  standalone: true,
  imports: [IconComponent, CapWordsComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './cap-chip.component.scss',
  templateUrl: './cap-chip.component.html',
})
export class CapChipComponent {
  readonly id = input.required<string>();
  readonly size = input('');
  readonly removable = input(false, { transform: (v: any) => v === '' || !!v });
  readonly remove = output<void>();
  readonly open = signal(false);
  readonly cap = computed(() => Caps.get(this.id()));
}
