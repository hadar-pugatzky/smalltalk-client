import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { skW, range } from '@core/ui-state/skeleton-clock.util';

@Component({
  selector: 'st-skel-facets',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skel-facets.component.scss',
  templateUrl: './skel-facets.component.html',
})
export class SkelFacetsComponent {
  readonly groups = input(4);
  readonly opts = input(4);
  readonly skW = skW;
  readonly grp = computed(() => range(this.groups()));
  optsOf = (g: number) => range(this.opts() - (g % 2));
}
