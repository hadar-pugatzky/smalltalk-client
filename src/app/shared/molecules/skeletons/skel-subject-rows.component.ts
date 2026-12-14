import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range, skW } from '@core/ui-state/skeleton-clock.util';

@Component({
  selector: 'st-skel-subject-rows',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skel-subject-rows.component.scss',
  templateUrl: './skel-subject-rows.component.html',
})
export class SkelSubjectRowsComponent {
  readonly n = input(7);
  readonly rows = computed(() => range(this.n()));
  readonly skW = skW;
}
