import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/domain/array.util';
import { skeletonWidth } from '@core/ui-state/skeleton-clock.util';

@Component({
  selector: 'app-skeleton-global-search-rows',
  standalone: true,
  imports: [SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skeleton-global-search-rows.component.scss',
  templateUrl: './skeleton-global-search-rows.component.html',
})
export class SkeletonGlobalSearchRowsComponent {
  public readonly $rowCount = input(6, { alias: 'rowCount' });
  public readonly $rows = computed(() => range(this.$rowCount()));
  public readonly skeletonWidth = skeletonWidth;
}
