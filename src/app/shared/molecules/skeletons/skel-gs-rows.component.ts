import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range, skW } from '@core/ui-state/skeleton-clock.util';

@Component({
  selector: 'st-skel-gs-rows',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skel-gs-rows.component.scss',
  templateUrl: './skel-gs-rows.component.html',
})
export class SkelGsRowsComponent {
  readonly n = input(6);
  readonly rows = computed(() => range(this.n()));
  readonly skW = skW;
}
