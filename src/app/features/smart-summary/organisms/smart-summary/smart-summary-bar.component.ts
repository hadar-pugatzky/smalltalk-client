import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { smartSummarySpan } from '@core/domain/smart-summary.util';

/** Molecule · smart-summary header strip above the chat list */
@Component({
  selector: 'app-smart-summary-bar',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './smart-summary-bar.component.scss',
  templateUrl: './smart-summary-bar.component.html',
})
export class SmartSummaryBarComponent {
  public readonly $days = input(1, { alias: 'days' });
  public readonly $openCount = input(0, { alias: 'openCount' });
  public readonly $total = input(0, { alias: 'total' });
  public readonly toggleAll = output<boolean>();
  public readonly $all = computed(() => this.$total() > 0 && this.$openCount() >= this.$total());
  public readonly $span = computed(() => smartSummarySpan(this.$days()));
}
