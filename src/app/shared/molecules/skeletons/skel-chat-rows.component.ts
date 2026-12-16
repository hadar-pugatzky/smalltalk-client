import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/domain/array.util';
import { skW } from '@core/ui-state/skeleton-clock.util';

/** Molecules · skeleton layouts for each pane (chat rows, users, messages, facets, global-search rows). */

@Component({
  selector: 'app-skel-chat-rows',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skel-chat-rows.component.scss',
  templateUrl: './skel-chat-rows.component.html',
})
export class SkelChatRowsComponent {
  public readonly $n = input(8, { alias: 'n' });
  public readonly $badge = input(false, { alias: 'badge', transform: (v: any) => v === '' || !!v });
  public readonly $rows = computed(() => range(this.$n()));
  public readonly skW = skW;
}
