import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/domain/array.util';
import { skW } from '@core/ui-state/skeleton-clock.util';

@Component({
  selector: 'app-skel-facets',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skel-facets.component.scss',
  templateUrl: './skel-facets.component.html',
})
export class SkelFacetsComponent {
  public readonly $groups = input(4, { alias: 'groups' });
  public readonly $opts = input(4, { alias: 'opts' });
  public readonly skW = skW;
  public readonly $grp = computed(() => range(this.$groups()));
  public optsOf = (g: number) => range(this.$opts() - (g % 2));
}
