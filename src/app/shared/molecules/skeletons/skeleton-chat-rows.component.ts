import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/domain/array.util';
import { skeletonWidth } from '@core/ui-state/skeleton-clock.util';

/** Molecules · skeleton layouts for each pane (chat rows, users, messages, facets, global-search rows). */

@Component({
  selector: 'app-skeleton-chat-rows',
  standalone: true,
  imports: [SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skeleton-chat-rows.component.scss',
  templateUrl: './skeleton-chat-rows.component.html',
})
export class SkeletonChatRowsComponent {
  public readonly $rowCount = input(8, { alias: 'rowCount' });
  public readonly $badge = input(false, { alias: 'badge', transform: (value: any) => value === '' || !!value });
  public readonly $rows = computed(() => range(this.$rowCount()));
  public readonly skeletonWidth = skeletonWidth;
}
