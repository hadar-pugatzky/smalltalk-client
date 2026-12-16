import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/domain/array.util';
import { skeletonWidth } from '@core/ui-state/skeleton-clock.util';

@Component({
  selector: 'app-skeleton-facets',
  standalone: true,
  imports: [SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skeleton-facets.component.scss',
  templateUrl: './skeleton-facets.component.html',
})
export class SkeletonFacetsComponent {
  public readonly $groups = input(4, { alias: 'groups' });
  public readonly $options = input(4, { alias: 'options' });
  public readonly skeletonWidth = skeletonWidth;
  public readonly $group = computed(() => range(this.$groups()));
  public optionsOf = (group: number) => range(this.$options() - (group % 2));
}
