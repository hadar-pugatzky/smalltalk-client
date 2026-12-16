import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { capsuleMarkParts } from '@core/domain/capsule-text.util';

/** Atom · capsule name with the typed part in bold */
@Component({
  selector: 'app-capsule-mark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './capsule-mark.component.scss',
  templateUrl: './capsule-mark.component.html',
})
export class CapsuleMarkComponent {
  public readonly $searchTerm = input('', { alias: 'searchTerm' });
  public readonly $name = input('', { alias: 'name' });
  public readonly $parts = computed(() => capsuleMarkParts(this.$searchTerm(), this.$name()));
}
