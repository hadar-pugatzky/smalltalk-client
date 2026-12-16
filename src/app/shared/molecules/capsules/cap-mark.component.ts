import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { capMarkParts } from '@core/domain/capsule-text.util';

/** Atom · capsule name with the typed part in bold */
@Component({
  selector: 'app-cap-mark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './cap-mark.component.scss',
  templateUrl: './cap-mark.component.html',
})
export class CapMarkComponent {
  public readonly $q = input('', { alias: 'q' });
  public readonly $name = input('', { alias: 'name' });
  public readonly $parts = computed(() => capMarkParts(this.$q(), this.$name()));
}
