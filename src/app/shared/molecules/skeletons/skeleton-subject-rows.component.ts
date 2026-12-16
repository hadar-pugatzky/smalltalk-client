import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/domain/array.util';
import { skeletonWidth } from '@core/ui-state/skeleton-clock.util';

@Component({
  selector: 'app-skeleton-subject-rows',
  standalone: true,
  imports: [SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skeleton-subject-rows.component.scss',
  templateUrl: './skeleton-subject-rows.component.html',
})
export class SkeletonSubjectRowsComponent {
  public readonly $rowCount = input(7, { alias: 'rowCount' });
  public readonly $rows = computed(() => range(this.$rowCount()));
  public readonly skeletonWidth = skeletonWidth;
}
