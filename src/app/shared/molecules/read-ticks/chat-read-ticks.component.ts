import { Component, ChangeDetectionStrategy, input, signal, computed } from '@angular/core';
import { TickGlyphComponent } from './tick-glyph.component';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { ReadPopoverComponent } from './read-popover.component';
import { ChatSummary } from '@core/types/chat.types';
import { lazyLoading } from '@core/ui-state/skeleton-clock.util';
import { Reads } from '@core/domain/read-receipts.util';
import { ReadRow } from '@shared/types/read-ticks.types';

/** Molecule · ticks on a chat row (all messages in the date range) */
@Component({
  selector: 'app-chat-read-ticks',
  standalone: true,
  imports: [TickGlyphComponent, SkeletonComponent, ReadPopoverComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './chat-read-ticks.component.scss',
  templateUrl: './chat-read-ticks.component.html',
})
export class ChatReadTicksComponent {
  public readonly $chat = input.required<ChatSummary>({ alias: 'chat' });
  public readonly $rect = signal<DOMRect | null>(null);
  public readonly $loading = computed(() => lazyLoading('c:' + this.$chat().id));
  public readonly $ids = computed(() => {
    Reads.version();
    return Reads.chatReaders(this.$chat());
  });
  public readonly $messageCount = computed(() => Reads.chatMessageIds(this.$chat()).length);
  public readonly $status = computed(() => {
    const ids = this.$ids();
    return !ids.length ? 'none' : ids.includes('me') ? 'me' : 'others';
  });
  public readonly $label = computed(() => {
    const status = this.$status();
    return status === 'none'
      ? 'אף אחד לא קרא את כל ההודעות בטווח התאריכים'
      : status === 'me'
        ? 'קראת את כל ההודעות בטווח · לחץ לפירוט'
        : `${this.$ids().length} קראו את כל ההודעות בטווח · לחץ לפירוט`;
  });
  public readonly $rows = computed<ReadRow[]>(() => this.$ids().map((id) => Reads.byId[id] as any));
}
