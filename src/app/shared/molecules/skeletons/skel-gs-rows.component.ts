import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/domain/array.util';
import { skW } from '@core/ui-state/skeleton-clock.util';

@Component({
  selector: 'app-skel-gs-rows',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skel-gs-rows.component.scss',
  templateUrl: './skel-gs-rows.component.html',
})
export class SkelGsRowsComponent {
  public readonly $n = input(6, { alias: 'n' });
  public readonly $rows = computed(() => range(this.$n()));
  public readonly skW = skW;
}
