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
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { QueuePanelMarkComponent } from './queue-panel-mark.component';
import { AppStore } from '@core/state/app.store';
import { corpus, TIME_ZONE } from '@core/data/corpus.db';
import { queuePanelMessageText, STQ } from '@core/domain/queues.model';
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
  public readonly corpus = corpus;
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly $queueId = input.required<string>({ alias: 'queueId' });
  public readonly $chatId = input.required<string>({ alias: 'chatId' });
  private _$body = viewChild<ElementRef<HTMLElement>>('body');
  public readonly $translation = signal<string | null>(null);
  public readonly $translationOpen = signal(false);
  public readonly $extension = signal<Record<string, { b: number; a: number; g: Record<number, 1> }>>({});
  public messageText = queuePanelMessageText;
  public byName = STQ.byName;
  public entry = STQ.entry;
  public entryFull = STQ.entryFull;
  public readonly $chat = computed<any>(() => corpus.chats.find((chat) => chat.id === this.$chatId()) || null);
  public readonly $queue = computed<any>(
    () => this.store.$state().queues.find((queue: any) => queue.id === this.$queueId()) || null,
  );
  public readonly $key = computed(() => this.$queueId() + '|' + this.$chatId());
  public readonly $entries = computed(() => {
    const chat = this.$chat();
    return chat
      ? chat.days.flatMap((day: any) => (day.msgs || []).map((message: any) => ({ m: message, day: day.date })))
      : [];
  });
  public readonly $seen = computed(() => this.store.$state().qSeen || {});
  public readonly $items = computed(() => {
    const queue = this.$queue();
    return queue ? STQ.itemsOf(queue).filter((item: any) => item.chatId === this.$chatId()) : [];
  });
  public readonly $byMessage = computed(() => Object.fromEntries(this.$items().map((item: any) => [item.msgId, item])));
  public readonly $pend = computed(() => this.$items().filter((item: any) => !this.$seen()[item.id]));
  public readonly $pendIds = computed(() => this.$pend().map((item: any) => item.id));
  public readonly $foreign = computed(() => this.$entries().some((entry: any) => entry.m.tr));
  public readonly $others = computed(() => {
    const byMessage: Record<string, any[]> = {};
    STQ.active(this.store.$state() as any).forEach((queue) => {
      if (queue.id !== this.$queueId()) {
        STQ.itemsOf(queue).forEach((item: any) => {
          if (item.chatId === this.$chatId()) {
            (byMessage[item.msgId] = byMessage[item.msgId] || []).push(queue);
          }
        });
      }
    });
    return byMessage;
  });
  public readonly $rows = computed(() => {
    const entries = this.$entries(),
      byMessage = this.$byMessage(),
      extension = this.$extension()[this.$key()] || { b: 0, a: 0, g: {} };
    const hits = entries
      .map((entry: any, index: number) => (byMessage[entry.m.id] ? index : -1))
      .filter((index: number) => index >= 0);
    const out: number[][] = [];
    if (hits.length) {
      const ranges = hits.map((hit: number) => [hit - QUEUE_PANEL_CONTEXT_LINES, hit + QUEUE_PANEL_CONTEXT_LINES]);
      ranges[0][0] -= extension.b * 5;
      ranges[ranges.length - 1][1] += extension.a * 5;
      ranges.forEach((range: number[]) => {
        range[0] = Math.max(0, range[0]);
        range[1] = Math.min(entries.length - 1, range[1]);
      });
      ranges.forEach((range: number[]) => {
        const last = out[out.length - 1];
        if (last && (range[0] <= last[1] + 1 || (extension.g as any)[range[0]])) {
          last[1] = Math.max(last[1], range[1]);
        } else {
          out.push(range.slice());
        }
      });
    }
    const rows: any[] = [];
    if (out.length && out[0][0] > 0) {
      rows.push({ t: 'more-b', k: 'mb', n: Math.min(5, out[0][0]) });
    }
    /* a day header goes in front of the first message of each day */
    out.reduce<string | null>((previousDay, span, spanIndex) => {
      if (spanIndex) {
        rows.push({ t: 'gap', k: 'g' + spanIndex, n: span[0] - out[spanIndex - 1][1] - 1, s0: span[0] });
      }
      return range(span[0], span[1] + 1).reduce<string | null>((day, index) => {
        if (entries[index].day !== day) {
          rows.push({ t: 'day', k: 'd' + index, day: entries[index].day });
        }
        rows.push({ t: 'msg', k: entries[index].m.id, m: entries[index].m });
        return entries[index].day;
      }, previousDay);
    }, null);
    const last = out.length ? out[out.length - 1][1] : entries.length - 1;
    if (last < entries.length - 1) {
      rows.push({ t: 'more-a', k: 'ma', n: Math.min(5, entries.length - 1 - last) });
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
  private _complexSearch() {
    return this.$extension()[this.$key()] || { b: 0, a: 0, g: {} };
  }
  public update(side: 'a' | 'b'): void {
    const extension = this._complexSearch();
    this.$extension.update((extensions) => ({
      ...extensions,
      [this.$key()]: { ...extension, [side]: extension[side] + 1 },
    }));
  }
  public openGap(start: number): void {
    const extension = this._complexSearch();
    this.$extension.update((extensions) => ({
      ...extensions,
      [this.$key()]: { ...extension, g: { ...extension.g, [start]: 1 } },
    }));
  }
  public openInChat(): void {
    const queueItems = this.$pend(),
      currentItems = this.$items();
    this.store.dispatch({
      type: 'OPEN_Q_MSG',
      chatId: this.$chatId(),
      msgId: (queueItems[0] || currentItems[0] || {}).msgId,
    });
  }
}
