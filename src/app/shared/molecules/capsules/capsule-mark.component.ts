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
  public readonly $query = input('', { alias: 'query' });
  public readonly $name = input('', { alias: 'name' });
  public readonly $parts = computed(() => capsuleMarkParts(this.$query(), this.$name()));
}
