import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ssSpan } from '@core/domain/smart-summary.util';

/** Molecule · smart-summary header strip above the chat list */
@Component({
  selector: 'app-ss-bar',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './ss-bar.component.scss',
  templateUrl: './ss-bar.component.html',
})
export class SmartSumBarComponent {
  public readonly $days = input(1, { alias: 'days' });
  public readonly $nOpen = input(0, { alias: 'nOpen' });
  public readonly $total = input(0, { alias: 'total' });
  public readonly toggleAll = output<boolean>();
  public readonly $all = computed(() => this.$total() > 0 && this.$nOpen() >= this.$total());
  public readonly $span = computed(() => ssSpan(this.$days()));
}
