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
import { TIME_ZONE, readLocalStorage, corpus, writeLocalStorage } from '@core/data/corpus.db';
import { queuePanelName, queuePanelMessageText, STQ } from '@core/domain/queues.model';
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
  public readonly TIME_ZONE = TIME_ZONE;
  public min = Math.min;
  public name = queuePanelName;
  public messageText = queuePanelMessageText;
  public entry = STQ.entry;
  public entryFull = STQ.entryFull;
  public byName = STQ.byName;
  public owner = STQ.owner;
  private _$boardElement = viewChild<ElementRef<HTMLElement>>('board');
  public readonly $config = signal<QueueConfig>({
    order: [],
    col: {},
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

  public readonly $seenMap = computed(() => this.store.$state().qSeen || {});
  public readonly $activeQueues = computed(() => STQ.active(this.store.$state() as any));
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
      .filter((queue) => !(config.hideEmpty && !this.pendOf(queue.id).length));
  });
  public readonly $panel = computed(() => {
    const panel = this.store.$state().qPanel,
      config = this.$config();
    return panel &&
      this.$columns().some((queue) => queue.id === panel.q && !config.col[queue.id]) &&
      corpus.chats.some((chat) => chat.id === panel.c)
      ? panel
      : null;
  });
  public queryLoad = () => skeletonOwner('qboard', 'init', 1100);

  constructor() {
    effect(() => {
      const focus = this.store.$state().qFocus,
        panel = this.$panel(),
        target = (focus && focus.q) || (panel && panel.q);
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
    this.setConfig((queueConfig) => ({ col: { ...queueConfig.col, [queueId]: value } }));
    if (value && this.$panel()?.q === queueId) {
      this.store.dispatch({ type: 'SET', qPanel: null });
    }
  }
  public setHistory(queueId: string, value: boolean): void {
    this.tabSwapQueueId = queueId;
    this.setConfig((queueConfig) => ({ hist: { ...(queueConfig.hist || {}), [queueId]: value } }));
  }

  public pendOf(queueId: string): any[] {
    return STQ.pend(this.store.$state() as any, queueId);
  }
  public historyOf(queue: any): QueueGroupRow[] {
    const seen = this.$seenMap();
    return STQ.itemsOf(queue)
      .filter((item: any) => seen[item.id])
      .sort(
        (first: any, second: any) =>
          (seen[second.id].at || '').localeCompare(seen[first.id].at || '') || second.key.localeCompare(first.key),
      )
      .map((item: any) => ({ q: queue.id, c: item.chatId, items: [item] }));
  }
  public groups(queueId: string): QueueGroupRow[] {
    const config = this.$config(),
      items = this.pendOf(queueId)
        .slice()
        .sort((first, second) => second.key.localeCompare(first.key));
    const groupRows: QueueGroupRow[] = config.grouped
      ? items.reduce<{ rows: QueueGroupRow[]; m: Record<string, QueueGroupRow> }>(
          (result, item) => {
            if (!result.m[item.chatId]) {
              result.m[item.chatId] = { q: queueId, c: item.chatId, items: [] };
              result.rows.push(result.m[item.chatId]);
            }
            result.m[item.chatId].items.push(item);
            return result;
          },
          { rows: [], m: {} },
        ).rows
      : items.map((item) => ({ q: queueId, c: item.chatId, items: [item] }));
    const sort = config.sort[queueId] || 'new',
      title = (id: string) => (corpus.chats.find((chat) => chat.id === id) || ({} as any)).title || '';
    groupRows.sort(
      sort === 'old'
        ? (firstRow, secondRow) =>
            firstRow.items[firstRow.items.length - 1].key.localeCompare(secondRow.items[secondRow.items.length - 1].key)
        : sort === 'sender'
          ? (firstRow, secondRow) =>
              config.grouped
                ? title(firstRow.c).localeCompare(title(secondRow.c))
                : queuePanelName(firstRow.items[0].sender).localeCompare(queuePanelName(secondRow.items[0].sender))
          : (firstRow, secondRow) => secondRow.items[0].key.localeCompare(firstRow.items[0].key),
    );
    return groupRows;
  }
  public cardModel(groupRow: QueueGroupRow): any {
    const chat: any = corpus.chats.find((candidate) => candidate.id === groupRow.c);
    if (!chat) {
      return null;
    }
    const item = groupRow.items[0],
      message =
        chat.days.flatMap((day: any) => day.msgs || []).find((candidate: any) => candidate.id === item.msgId) || {};
    return { c: chat, i: item, m: message, n: groupRow.items.length, k: groupRow.q + groupRow.c + item.id };
  }
  public isSelected(groupRow: QueueGroupRow): boolean {
    const panel = this.$panel();
    return !!panel && panel.q === groupRow.q && panel.c === groupRow.c;
  }
  public open(groupRow: QueueGroupRow): void {
    if (!this.isSelected(groupRow)) {
      this.store.dispatch({ type: 'SET', qPanel: { q: groupRow.q, c: groupRow.c } });
    }
  }
  public seenAll(groupRow: QueueGroupRow): void {
    this.store.dispatch({ type: 'Q_SEEN', ids: groupRow.items.map((item) => item.id) });
  }

  private _center(queueId: string): void {
    const board = this._$boardElement()?.nativeElement,
      column = board && board.querySelector('[data-qcol="' + queueId + '"]');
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
    const wheelState: { acc: number; lock: number; mode: string | null; lockCb: Element | null; last: number } = {
      acc: 0,
      lock: 0,
      mode: null,
      lockCb: null,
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
        wheelState.lockCb = columnBody;
      }
      wheelState.last = now;
      if (wheelState.mode === 'v') {
        if (isHorizontal || columnBody !== wheelState.lockCb || !canScrollVertically(columnBody, event.deltaY)) {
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
      wheelState.acc += delta;
      if (Math.abs(wheelState.acc) < 24) {
        return;
      }
      const direction = Math.sign(wheelState.acc);
      wheelState.acc = 0;
      const columns = [...board.querySelectorAll('[data-qcol]')],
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
      columns = [...board.querySelectorAll<HTMLElement>('[data-qcol]')];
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
