import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { CapsuleWordsComponent } from './capsule-words.component';
import { Capsules } from '@core/domain/capsules.util';

/** Molecule · capsule chip (click → its words) */
@Component({
  selector: 'app-capsule-chip',
  standalone: true,
  imports: [IconComponent, CapsuleWordsComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './capsule-chip.component.scss',
  templateUrl: './capsule-chip.component.html',
})
export class CapsuleChipComponent {
  public readonly $capsuleId = input.required<string>({ alias: 'capsuleId' });
  public readonly $size = input('', { alias: 'size' });
  public readonly $removable = input(false, { alias: 'removable', transform: (value: any) => value === '' || !!value });
  public readonly remove = output<void>();
  public readonly $open = signal(false);
  public readonly $capsule = computed(() => Capsules.get(this.$capsuleId()));
}
