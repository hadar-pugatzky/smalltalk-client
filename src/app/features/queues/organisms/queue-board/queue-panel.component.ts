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
import { QueuePanelMarkComponent } from './queue-panel-mark.component';
import { AppStore } from '@core/state/app.store';
import { QueuesStore } from '@core/state/queues.store';
import { ChatsStore } from '@core/state/chats.store';
import { MessagesStore } from '@core/state/messages.store';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { queuePanelMessageText, QueueModel } from '@core/domain/queues.model';
import { QUEUE_PANEL_CONTEXT_LINES } from '@features/queues/consts/queue-board.consts';

/** Molecule · context panel: the queue's hits inside one chat, with surrounding messages */
@Component({
  selector: 'app-queue-panel',
  standalone: true,
  imports: [IconComponent, AvatarComponent, PersonNameComponent, OutsideDirective, QueuePanelMarkComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './queue-panel.component.scss',
  templateUrl: './queue-panel.component.html',
})
export class QueuePanelComponent {
  public readonly store = inject(AppStore);
  public readonly queuesStore = inject(QueuesStore);
  private readonly _chatsStore = inject(ChatsStore);
  private readonly _messagesStore = inject(MessagesStore);
  public readonly translators = TRANSLATORS;
  public readonly appsStore = inject(AppsStore);
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly $queueId = input.required<string>({ alias: 'queueId' });
  public readonly $chatId = input.required<string>({ alias: 'chatId' });
  private _$body = viewChild<ElementRef<HTMLElement>>('body');
  public readonly $translation = signal<string | null>(null);
  public readonly $translationOpen = signal(false);
  public readonly $extension = signal<Record<string, { before: number; after: number; gaps: Record<number, 1> }>>({});
  public messageText = queuePanelMessageText;
  public byName = QueueModel.byName;
  public entry = QueueModel.entry;
  public entryFull = QueueModel.entryFull;
  public readonly $chat = computed(() => this._chatsStore.chatById(this.$chatId()) ?? null);
  public readonly $queue = computed<any>(
    () => this.queuesStore.entities().find((queue: any) => queue.id === this.$queueId()) || null,
  );
  public readonly $key = computed(() => this.$queueId() + '|' + this.$chatId());
  public readonly $entries = computed(() => {
    return this._messagesStore
      .days(this.$chatId())
      .flatMap((day) => day.msgs.map((message: any) => ({ message, day: day.date })));
  });
  public readonly $seen = computed(() => this.queuesStore.seen());
  public readonly $items = computed(() => {
    const queue = this.$queue();
    return queue ? QueueModel.itemsOf(queue).filter((item: any) => item.chatId === this.$chatId()) : [];
  });
  public readonly $byMessage = computed(() =>
    Object.fromEntries(this.$items().map((item: any) => [item.messageId, item])),
  );
  public readonly $pending = computed(() => this.$items().filter((item: any) => !this.$seen()[item.id]));
  public readonly $pendingIds = computed(() => this.$pending().map((item: any) => item.id));
  public readonly $foreign = computed(() => this.$entries().some((entry: any) => entry.message.translation));
  public readonly $others = computed(() => {
    const byMessage: Record<string, any[]> = {};
    QueueModel.active(this.queuesStore.queueState()).forEach((queue) => {
      if (queue.id !== this.$queueId()) {
        QueueModel.itemsOf(queue).forEach((item: any) => {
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
        if (last && (range[0] <= last[1] + 1 || (extension.gaps as any)[range[0]])) {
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
          gapStart: span[0],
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
  constructor() {
    effect(() => {
      this.$key();
      untracked(() =>
        requestAnimationFrame(() => {
          const body = this._$body()?.nativeElement,
            highlight =
              body &&
              ((body.querySelector('.queue-panel-message.hit:not(.done)') ||
                body.querySelector('.queue-panel-message.hit')) as HTMLElement | null);
          if (body && highlight) {
            body.scrollTop = highlight.offsetTop - body.offsetTop - 90;
          }
        }),
      );
    });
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
  }
  public openGap(start: number): void {
    const extension = this._currentExtension();
    this.$extension.update((extensions) => ({
      ...extensions,
      [this.$key()]: { ...extension, gaps: { ...extension.gaps, [start]: 1 } },
    }));
  }
  public openInChat(): void {
    const queueItems = this.$pending(),
      currentItems = this.$items();
    this.store.dispatch({
      type: 'OPEN_QUEUE_MESSAGE',
      chatId: this.$chatId(),
      msgId: (queueItems[0] || currentItems[0] || {}).messageId,
    });
  }
}
