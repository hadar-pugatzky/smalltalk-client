import { range } from '@core/domain/array.util';
import {
  Component,
  ChangeDetectionStrategy,
  inject,
  input,
  viewChild,
  ElementRef,
  signal,
  computed,
  effect,
  untracked,
} from '@angular/core';
import { TRANSLATORS } from '@core/consts/translators.consts';
import { AppsStore } from '@core/state/apps.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { QueuePanelMarkComponent } from './queue-panel-mark.component';
import { AppStore } from '@core/state/app.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { QueueItemsStore } from '@core/state/queue-items.store';
import { ChatsStore } from '@core/state/chats.store';
import { MessagesStore } from '@core/state/messages.store';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { queuePanelMessageText, QueueModel } from '@core/domain/queues.model';
import { QUEUE_PANEL_CONTEXT_LINES } from '@features/queues/consts/queue-board.consts';

/** Molecule · context panel: the queue's hits inside one chat, with surrounding messages */
@Component({
  selector: 'app-queue-panel',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    PersonNameComponent,
    OutsideDirective,
    QueuePanelMarkComponent,
    SkeletonNoteComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './queue-panel.component.scss',
  templateUrl: './queue-panel.component.html',
})
export class QueuePanelComponent {
  public readonly store = inject(AppStore);
  private readonly _savedSearchesStore = inject(SavedSearchesStore);
  private readonly _chatsStore = inject(ChatsStore);
  private readonly _queueItemsStore = inject(QueueItemsStore);
  private readonly _messagesStore = inject(MessagesStore);
  public readonly translators = TRANSLATORS;
  public readonly appsStore = inject(AppsStore);
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly $queueId = input.required<string>({ alias: 'queueId' });
  public readonly $chatId = input.required<string>({ alias: 'chatId' });
  private _$body = viewChild<ElementRef<HTMLElement>>('body');
  public readonly $translation = signal<string | null>(null);
  public readonly $translationOpen = signal(false);
  public readonly $extension = signal<Record<string, { before: number; after: number; gaps: Record<string, 1> }>>({});
  public messageText = queuePanelMessageText;
  public readonly $chat = computed(() => this._chatsStore.chatById(this.$chatId()) ?? null);
  public readonly $queue = computed(() => this._savedSearchesStore.entityMap()[this.$queueId()] ?? null);
  public readonly $key = computed(() => this.$queueId() + '|' + this.$chatId());
  public readonly $entries = computed(() => {
    return this._messagesStore
      .days(this.$chatId())
      .flatMap((day) => day.msgs.map((message: any) => ({ message, day: day.date })));
  });
  public readonly $items = computed(() => {
    const queue = this.$queue();
    return queue
      ? QueueModel.itemsOf(this._queueItemsStore.queueState(), queue.id).filter(
          (item: any) => item.chatId === this.$chatId(),
        )
      : [];
  });
  public readonly $byMessage = computed(() =>
    Object.fromEntries(this.$items().map((item: any) => [item.messageId, item])),
  );
  public readonly $foreign = computed(() => this.$entries().some((entry: any) => entry.message.translation));
  public readonly $others = computed(() => {
    const byMessage: Record<string, any[]> = {};
    this._savedSearchesStore.queues().forEach((queue) => {
      if (queue.id !== this.$queueId()) {
        QueueModel.itemsOf(this._queueItemsStore.queueState(), queue.id).forEach((item: any) => {
          if (item.chatId === this.$chatId()) {
            (byMessage[item.messageId] = byMessage[item.messageId] || []).push(queue);
          }
        });
      }
    });
    return byMessage;
  });
  public readonly $rows = computed(() => {
    const entries = this.$entries(),
      byMessage = this.$byMessage(),
      extension = this.$extension()[this.$key()] || { before: 0, after: 0, gaps: {} };
    const hits = entries
      .map((entry: any, index: number) => (byMessage[entry.message.id] ? index : -1))
      .filter((index: number) => index >= 0);
    const out: number[][] = [];
    if (hits.length) {
      const ranges = hits.map((hit: number) => [hit - QUEUE_PANEL_CONTEXT_LINES, hit + QUEUE_PANEL_CONTEXT_LINES]);
      ranges[0][0] -= extension.before * 5;
      ranges[ranges.length - 1][1] += extension.after * 5;
      ranges.forEach((range: number[]) => {
        range[0] = Math.max(0, range[0]);
        range[1] = Math.min(entries.length - 1, range[1]);
      });
      ranges.forEach((range: number[]) => {
        const last = out[out.length - 1];
        if (last && (range[0] <= last[1] + 1 || (extension.gaps as Record<string, 1>)[entries[range[0]].message.id])) {
          last[1] = Math.max(last[1], range[1]);
        } else {
          out.push(range.slice());
        }
      });
    }
    const rows: any[] = [];
    if (out.length && out[0][0] > 0) {
      rows.push({ type: 'more-before', key: 'more-before', count: Math.min(5, out[0][0]) });
    }
    /* a day header goes in front of the first message of each day */
    out.reduce<string | null>((previousDay, span, spanIndex) => {
      if (spanIndex) {
        rows.push({
          type: 'gap',
          key: 'gap-' + spanIndex,
          count: span[0] - out[spanIndex - 1][1] - 1,
          gapStart: entries[span[0]].message.id,
        });
      }
      return range(span[0], span[1] + 1).reduce<string | null>((day, index) => {
        if (entries[index].day !== day) {
          rows.push({ type: 'day', key: 'day-' + index, day: entries[index].day });
        }
        rows.push({ type: 'message', key: entries[index].message.id, message: entries[index].message });
        return entries[index].day;
      }, previousDay);
    }, null);
    const last = out.length ? out[out.length - 1][1] : entries.length - 1;
    if (last < entries.length - 1) {
      rows.push({ type: 'more-after', key: 'more-after', count: Math.min(5, entries.length - 1 - last) });
    }
    return rows;
  });
  /** the panel's queue and chat, with the matches it has to show */
  private readonly _$matchesKey = computed(
    () =>
      this.$key() +
      '|' +
      this.$items()
        .map((item) => item.messageId)
        .join(),
  );
  public readonly $isLoading = computed(() => this._messagesStore.isLoading(this.$chatId()));
  private _scrolledKey = '';
  constructor() {
    effect(() => {
      this._$matchesKey();
      untracked(() => void this._loadMatches());
    });
  }
  /** Loads the chat around the newest match and back to the oldest one, then shows the newest match. */
  private async _loadMatches(): Promise<void> {
    const key = this.$key(),
      chatId = this.$chatId(),
      items = this.$items();
    if (!items.length) {
      return;
    }
    await this._messagesStore.open(chatId, this.store.ownerFor(chatId), items[0].messageId);
    await this._loadBackTo(key, chatId, items[items.length - 1].messageId);
    if (this.$key() === key && this._scrolledKey !== key) {
      this._scrolledKey = key;
      requestAnimationFrame(() => this._scrollToMatch());
    }
  }
  /** Older pages until the message is loaded; stops when the panel moves on or a page does not arrive. */
  private async _loadBackTo(key: string, chatId: string, messageId: string): Promise<void> {
    const firstId = (): string | undefined => this._messagesStore.days(chatId)[0]?.msgs[0]?.id;
    const before = firstId();
    if (this.$key() !== key || this._messagesStore.find(chatId, messageId)) {
      return;
    }
    await this._messagesStore.loadOlder(chatId);
    if (firstId() !== before) {
      await this._loadBackTo(key, chatId, messageId);
    }
  }
  private _scrollToMatch(): void {
    const body = this._$body()?.nativeElement;
    const highlight = [...(body?.querySelectorAll<HTMLElement>('.queue-panel-message.hit') ?? [])].at(-1);
    if (body && highlight) {
      body.scrollTop = highlight.offsetTop - body.offsetTop - 90;
    }
  }
  private _currentExtension() {
    return this.$extension()[this.$key()] || { before: 0, after: 0, gaps: {} };
  }
  public extend(side: 'before' | 'after'): void {
    const extension = this._currentExtension();
    this.$extension.update((extensions) => ({
      ...extensions,
      [this.$key()]: { ...extension, [side]: extension[side] + 1 },
    }));
    void (side === 'before'
      ? this._messagesStore.loadOlder(this.$chatId())
      : this._messagesStore.loadNewer(this.$chatId()));
  }
  /** `messageId`: the first message after the gap (indexes shift when older messages load) */
  public openGap(messageId: string): void {
    const extension = this._currentExtension();
    this.$extension.update((extensions) => ({
      ...extensions,
      [this.$key()]: { ...extension, gaps: { ...extension.gaps, [messageId]: 1 } },
    }));
  }
  public openInChat(): void {
    this.store.dispatch({
      type: 'OPEN_QUEUE_MESSAGE',
      chatId: this.$chatId(),
      msgId: this.$items()[0]?.messageId,
    });
  }
}
