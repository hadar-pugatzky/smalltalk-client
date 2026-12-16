import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/domain/array.util';
import { skW } from '@core/ui-state/skeleton-clock.util';

@Component({
  selector: 'app-skel-subject-rows',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skel-subject-rows.component.scss',
  templateUrl: './skel-subject-rows.component.html',
})
export class SkelSubjectRowsComponent {
  public readonly $n = input(7, { alias: 'n' });
  public readonly $rows = computed(() => range(this.$n()));
  public readonly skW = skW;
}
