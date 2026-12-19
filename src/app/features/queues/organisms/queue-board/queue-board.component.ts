import { argMin } from '@core/domain/array.util';
import {
  Component,
  ChangeDetectionStrategy,
  AfterViewInit,
  OnDestroy,
  inject,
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
import { QueuePanelComponent } from './queue-panel.component';
import { QueueColumnBodyComponent } from './queue-column-body.component';
import { QueueSortComponent } from './queue-sort.component';
import { AppStore } from '@core/state/app.store';
import { QueuesStore } from '@core/state/queues.store';
import { ChatsStore } from '@core/state/chats.store';
import { MessagesStore } from '@core/state/messages.store';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { readLocalStorage, writeLocalStorage } from '@core/domain/local-storage.util';
import { queuePanelName, queuePanelMessageText, QueueModel } from '@core/domain/queues.model';
import { QueueConfig, QueueGroupRow } from '@features/queues/types/queue-board.types';
import { QUEUE_PANEL_LOCAL_STORAGE } from '@features/queues/consts/queue-board.consts';
import { skeletonOwner } from '@core/ui-state/skeleton-clock.util';

/** Organism · the saved-search queue board */
@Component({
  selector: 'app-queue-board',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    PersonNameComponent,
    OutsideDirective,
    QueuePanelMarkComponent,
    QueuePanelComponent,
    QueueColumnBodyComponent,
    QueueSortComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './queue-board.component.scss',
  templateUrl: './queue-board.component.html',
})
export class QueueBoardComponent implements AfterViewInit, OnDestroy {
  public readonly store = inject(AppStore);
  public readonly queuesStore = inject(QueuesStore);
  private readonly _chatsStore = inject(ChatsStore);
  private readonly _messagesStore = inject(MessagesStore);
  public readonly TIME_ZONE = TIME_ZONE;
  public min = Math.min;
  public name = queuePanelName;
  public messageText = queuePanelMessageText;
  public entry = QueueModel.entry;
  public entryFull = QueueModel.entryFull;
  public byName = QueueModel.byName;
  public owner = QueueModel.owner;
  private _$boardElement = viewChild<ElementRef<HTMLElement>>('board');
  public readonly $config = signal<QueueConfig>({
    order: [],
    collapsed: {},
    hideEmpty: false,
    dense: false,
    grouped: true,
    sort: {},
    ...readLocalStorage<any>(QUEUE_PANEL_LOCAL_STORAGE, {}),
  });
  public readonly $sortLoad = signal<Record<string, boolean>>({});
  public readonly $over = signal<string | null>(null);
  public readonly $dragging = signal<string | null>(null);
  public readonly $viewOpen = signal(false);
  public readonly $tick = signal(0);
  public tabSwapQueueId: string | null = null;
  private _drag: string | null = null;
  private _sortTimers: Record<string, any> = {};
  private _interval: any;
  private _wheelOff: (() => void) | null = null;

  public readonly $seenMap = computed(() => this.queuesStore.seen());
  public readonly $activeQueues = computed(() => QueueModel.active(this.queuesStore.queueState()));
  public readonly $order = computed(() => {
    const order = this.$config().order,
      queues = this.$activeQueues();
    return [
      ...order.filter((id) => queues.some((queue) => queue.id === id)),
      ...queues.map((queue) => queue.id).filter((id) => !order.includes(id)),
    ];
  });
  public readonly $columns = computed(() => {
    const queues = this.$activeQueues(),
      config = this.$config();
    return this.$order()
      .map((id) => queues.find((queue) => queue.id === id)!)
      .filter((queue) => !(config.hideEmpty && !this.pendingOf(queue.id).length));
  });
  public readonly $panel = computed(() => {
    const panel = this.store.$state().queuePanel,
      config = this.$config();
    return panel &&
      this.$columns().some((queue) => queue.id === panel.queueId && !config.collapsed[queue.id]) &&
      !!this._chatsStore.chatById(panel.chatId)
      ? panel
      : null;
  });
  public queryLoad = () => skeletonOwner('queueBoard', 'init', 1100);

  constructor() {
    effect(() => {
      const focus = this.store.$state().queueFocus,
        panel = this.$panel(),
        target = (focus && focus.queueId) || (panel && panel.queueId);
      if (target) {
        untracked(() =>
          requestAnimationFrame(() => {
            this._center(target);
            requestAnimationFrame(() => this._center(target));
          }),
        );
      }
    });
  }
  public ngAfterViewInit(): void {
    this._interval = setInterval(() => this.$tick.update((tick) => tick + 1), 60000);
    this._bindWheel();
  }
  public ngOnDestroy(): void {
    clearInterval(this._interval);
    this._wheelOff?.();
    Object.values(this._sortTimers).forEach(clearTimeout);
  }

  public setConfig(patch: Partial<QueueConfig> | ((queueConfig: QueueConfig) => Partial<QueueConfig>)): void {
    this.$config.update((queueConfig) => {
      const next = { ...queueConfig, ...(typeof patch === 'function' ? patch(queueConfig) : patch) };
      writeLocalStorage(QUEUE_PANEL_LOCAL_STORAGE, next);
      return next;
    });
  }
  public setSort(queueId: string, value: string): void {
    this.setConfig((queueConfig) => ({ sort: { ...queueConfig.sort, [queueId]: value } }));
    clearTimeout(this._sortTimers[queueId]);
    this.$sortLoad.update((loading) => ({ ...loading, [queueId]: true }));
    this._sortTimers[queueId] = setTimeout(
      () => this.$sortLoad.update((loading) => ({ ...loading, [queueId]: false })),
      700,
    );
  }
  public setColumn(queueId: string, value: boolean): void {
    this.setConfig((queueConfig) => ({ collapsed: { ...queueConfig.collapsed, [queueId]: value } }));
    if (value && this.$panel()?.queueId === queueId) {
      this.store.dispatch({ type: 'SET', queuePanel: null });
    }
  }
  public setHistory(queueId: string, value: boolean): void {
    this.tabSwapQueueId = queueId;
    this.setConfig((queueConfig) => ({ showHistory: { ...(queueConfig.showHistory || {}), [queueId]: value } }));
  }

  public pendingOf(queueId: string): any[] {
    return QueueModel.pending(this.queuesStore.queueState(), queueId);
  }
  public historyOf(queue: any): QueueGroupRow[] {
    const seen = this.$seenMap();
    return QueueModel.itemsOf(queue)
      .filter((item: any) => seen[item.id])
      .sort(
        (first: any, second: any) =>
          (seen[second.id].at || '').localeCompare(seen[first.id].at || '') || second.key.localeCompare(first.key),
      )
      .map((item: any) => ({ queueId: queue.id, chatId: item.chatId, items: [item] }));
  }
  public groups(queueId: string): QueueGroupRow[] {
    const config = this.$config(),
      items = this.pendingOf(queueId)
        .slice()
        .sort((first, second) => second.key.localeCompare(first.key));
    const groupRows: QueueGroupRow[] = config.grouped
      ? items.reduce<{ rows: QueueGroupRow[]; byChatId: Record<string, QueueGroupRow> }>(
          (result, item) => {
            if (!result.byChatId[item.chatId]) {
              result.byChatId[item.chatId] = { queueId: queueId, chatId: item.chatId, items: [] };
              result.rows.push(result.byChatId[item.chatId]);
            }
            result.byChatId[item.chatId].items.push(item);
            return result;
          },
          { rows: [], byChatId: {} },
        ).rows
      : items.map((item) => ({ queueId: queueId, chatId: item.chatId, items: [item] }));
    const sort = config.sort[queueId] || 'new',
      title = (id: string) => this._chatsStore.chatById(id)?.title ?? '';
    groupRows.sort(
      sort === 'old'
        ? (firstRow, secondRow) =>
            firstRow.items[firstRow.items.length - 1].key.localeCompare(secondRow.items[secondRow.items.length - 1].key)
        : sort === 'sender'
          ? (firstRow, secondRow) =>
              config.grouped
                ? title(firstRow.chatId).localeCompare(title(secondRow.chatId))
                : queuePanelName(firstRow.items[0].sender).localeCompare(queuePanelName(secondRow.items[0].sender))
          : (firstRow, secondRow) => secondRow.items[0].key.localeCompare(firstRow.items[0].key),
    );
    return groupRows;
  }
  public cardModel(groupRow: QueueGroupRow): any {
    const chat = this._chatsStore.chatById(groupRow.chatId);
    if (!chat) {
      return null;
    }
    const item = groupRow.items[0],
      message = this._messagesStore.find(chat.id, item.messageId)?.message ?? {};
    return { chat, item, message, count: groupRow.items.length, key: groupRow.queueId + groupRow.chatId + item.id };
  }
  public isSelected(groupRow: QueueGroupRow): boolean {
    const panel = this.$panel();
    return !!panel && panel.queueId === groupRow.queueId && panel.chatId === groupRow.chatId;
  }
  public open(groupRow: QueueGroupRow): void {
    if (!this.isSelected(groupRow)) {
      this.store.dispatch({ type: 'SET', queuePanel: { queueId: groupRow.queueId, chatId: groupRow.chatId } });
    }
  }
  public seenAll(groupRow: QueueGroupRow): void {
    this.store.dispatch({ type: 'MARK_QUEUE_SEEN', ids: groupRow.items.map((item) => item.id) });
  }

  private _center(queueId: string): void {
    const board = this._$boardElement()?.nativeElement,
      column = board && board.querySelector('[data-queue-column="' + queueId + '"]');
    if (!board || !column) {
      return;
    }
    const columnRect = column.getBoundingClientRect(),
      boardRect = board.getBoundingClientRect();
    board.scrollLeft += columnRect.left + columnRect.width / 2 - (boardRect.left + boardRect.width / 2);
  }
  /** wheel gesture lock: the axis chosen when a wheel gesture starts holds until the wheel idles */
  private _bindWheel(): void {
    const board = this._$boardElement()?.nativeElement;
    if (!board) {
      return;
    }
    /* wheel gesture state, kept between events */
    const wheelState: {
      accumulatedDelta: number;
      lock: number;
      mode: string | null;
      lockedColumnBody: Element | null;
      last: number;
    } = {
      accumulatedDelta: 0,
      lock: 0,
      mode: null,
      lockedColumnBody: null,
      last: 0,
    };
    const IDLE = 220;
    const canScrollVertically = (element: Element | null, deltaY: number) =>
      !!element &&
      element.scrollHeight > element.clientHeight + 1 &&
      (deltaY < 0 ? element.scrollTop > 0 : element.scrollTop + element.clientHeight < element.scrollHeight - 1);
    const onWheel = (event: WheelEvent) => {
      const now = Date.now(),
        isHorizontal = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const columnBody = (event.target as Element).closest?.('.queue-column-body') || null;
      if (now - wheelState.last > IDLE) {
        wheelState.mode = isHorizontal ? 'nh' : canScrollVertically(columnBody, event.deltaY) ? 'v' : 'h';
        wheelState.lockedColumnBody = columnBody;
      }
      wheelState.last = now;
      if (wheelState.mode === 'v') {
        if (
          isHorizontal ||
          columnBody !== wheelState.lockedColumnBody ||
          !canScrollVertically(columnBody, event.deltaY)
        ) {
          event.preventDefault();
        }
        return;
      }
      if (isHorizontal) {
        return;
      }
      event.preventDefault();
      if (wheelState.mode === 'nh' || board.scrollWidth <= board.clientWidth) {
        return;
      }
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? board.clientWidth : 1);
      if (!board.closest('.panel-open')) {
        board.scrollLeft -= delta;
        return;
      }
      if (now < wheelState.lock) {
        return;
      }
      wheelState.accumulatedDelta += delta;
      if (Math.abs(wheelState.accumulatedDelta) < 24) {
        return;
      }
      const direction = Math.sign(wheelState.accumulatedDelta);
      wheelState.accumulatedDelta = 0;
      const columns = [...board.querySelectorAll('[data-queue-column]')],
        boardRect = board.getBoundingClientRect(),
        middle = boardRect.left + boardRect.width / 2;
      const index = Math.max(
        0,
        argMin(columns, (element) => {
          const rect = element.getBoundingClientRect();
          return Math.abs(rect.left + rect.width / 2 - middle);
        }),
      );
      const targetColumn = columns[Math.max(0, Math.min(columns.length - 1, index + direction))];
      if (!targetColumn || targetColumn === columns[index]) {
        return;
      }
      const targetRect = targetColumn.getBoundingClientRect();
      wheelState.lock = now + 380;
      board.scrollBy({ left: targetRect.left + targetRect.width / 2 - middle, behavior: 'smooth' });
    };
    board.addEventListener('wheel', onWheel, { passive: false });
    this._wheelOff = () => board.removeEventListener('wheel', onWheel);
  }
  public dragStart(event: DragEvent, id: string): void {
    this._drag = id;
    this.$dragging.set(id);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
    }
  }
  public dragEnd(): void {
    this._drag = null;
    this.$over.set(null);
    this.$dragging.set(null);
  }
  public boardOver(event: DragEvent): void {
    if (!this._drag) {
      return;
    }
    event.preventDefault();
    const board = this._$boardElement()!.nativeElement,
      columns = [...board.querySelectorAll<HTMLElement>('[data-queue-column]')];
    if (!columns.length) {
      return;
    }
    const pointerX = event.clientX,
      isRtl = getComputedStyle(board).direction === 'rtl',
      order = this.$order();
    const column =
      columns[
        Math.max(
          0,
          argMin(columns, (element) => {
            const rect = element.getBoundingClientRect();
            return pointerX < rect.left ? rect.left - pointerX : pointerX > rect.right ? pointerX - rect.right : 0;
          }),
        )
      ];
    const columnRect = column.getBoundingClientRect(),
      middle = columnRect.left + columnRect.width / 2,
      isBefore = isRtl ? pointerX > middle : pointerX < middle,
      id = column.dataset['qcol']!;
    const at = order.indexOf(id) + (isBefore ? 0 : 1),
      fromIndex = order.indexOf(this._drag);
    const marker = fromIndex === at || fromIndex + 1 === at ? null : id + (isBefore ? ':s' : ':e');
    if (marker !== this.$over()) {
      this.$over.set(marker);
    }
  }
  public boardDrop(event: DragEvent): void {
    event.preventDefault();
    const from = this._drag,
      over = this.$over();
    this.dragEnd();
    if (!from || !over) {
      return;
    }
    const [id, side] = over.split(':');
    const order = this.$order().filter((id) => id !== from);
    order.splice(order.indexOf(id) + (side === 'e' ? 1 : 0), 0, from);
    this.setConfig({ order: order });
  }
}
