import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { AVATAR_COLORS } from '@core/consts/apps.consts';
import { isTextMatch, sortByText } from '@core/domain/alerts.util';
import { describe } from '@core/domain/message-description.util';
import { Nickname } from '@core/domain/nickname.util';
import { AlertRulesStore } from '@core/state/alert-rules.store';
import { AlertsStore } from '@core/state/alerts.store';
import { AppStore } from '@core/state/app.store';
import { ChatsStore } from '@core/state/chats.store';
import { UsersStore } from '@core/state/users.store';
import { Alert, AlertSort, AlertSortKey } from '@core/types/alerts.types';
import { AlertsView } from '@core/types/app.types';
import { Person } from '@core/types/chat.types';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { AlertFoldersComponent } from '@features/alerts/molecules/alert-folders/alert-folders.component';
import { AlertRowComponent } from '@features/alerts/molecules/alert-row/alert-row.component';
import { AlertSkeletonComponent } from '@features/alerts/molecules/alert-skeleton/alert-skeleton.component';
import { AlertSortBarComponent } from '@features/alerts/molecules/alert-sort-bar/alert-sort-bar.component';
import { AlertsEmptyComponent } from '@features/alerts/molecules/alerts-empty/alerts-empty.component';
import { AlertsFilterComponent } from '@features/alerts/molecules/alerts-filter/alerts-filter.component';
import { AlertPanelComponent } from '@features/alerts/organisms/alert-panel/alert-panel.component';
import { ALERT_ROWS_END_DISTANCE, ALERT_ROWS_STEP } from '@features/alerts/consts/alert-list.consts';
import { ALERT_RULES_LABELS, ALERTS_FILTER_LABELS, ALERTS_LABELS } from '@features/alerts/mapping/alerts.label-map';
import { AlertFolder } from '@features/alerts/types/alert-folder.types';

/** Organism · the user's alerts in folders by name, with the picked one's message beside them */
@Component({
  selector: 'app-alert-list',
  standalone: true,
  imports: [
    IconComponent,
    SkeletonNoteComponent,
    AlertFoldersComponent,
    AlertRowComponent,
    AlertPanelComponent,
    AlertSkeletonComponent,
    AlertSortBarComponent,
    AlertsEmptyComponent,
    AlertsFilterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './alert-list.component.scss',
  templateUrl: './alert-list.component.html',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class AlertListComponent {
  private readonly _store = inject(AppStore);
  private readonly _element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly _injector = inject(Injector);
  public readonly chatsStore = inject(ChatsStore);
  private readonly _usersStore = inject(UsersStore);
  public readonly alertsStore = inject(AlertsStore);
  public readonly alertRulesStore = inject(AlertRulesStore);
  public readonly labels = ALERTS_LABELS;
  public readonly filterLabels = ALERTS_FILTER_LABELS;
  public readonly errorLabels = ALERT_RULES_LABELS;
  private readonly _$selectedId = signal<string | null>(null);
  public readonly $searchTerm = signal('');
  public readonly $isOnlyUnseen = signal(false);
  /** marked as seen while only the unseen ones show: they stay in place until the filter changes */
  private readonly _$keptIds = signal<string[]>([]);
  private readonly _$rowCount = signal(ALERT_ROWS_STEP);
  /** by the texts its row shows: the alert's name, the sender, the app, the chat and the message */
  private readonly _$found = computed(() => {
    /* a nickname that was given, hidden or shown changes the names in place */
    Nickname.version();
    return this.alertsStore
      .alerts()
      .filter(({ id, isSeen }) => !this.$isOnlyUnseen() || !isSeen || this._$keptIds().includes(id))
      .filter((alert) => isTextMatch(this.$searchTerm(), this._rowTexts(alert)));
  });
  /** a different colour for each name, the same one whatever is filtered */
  private readonly _$colors = computed(() => {
    const names = [...new Set(this.alertsStore.alerts().map(({ ruleName }) => ruleName))].sort();
    return new Map(names.map((name, index) => [name, AVATAR_COLORS[index % AVATAR_COLORS.length]]));
  });
  /** the one with the newest message first */
  public readonly $folders = computed<AlertFolder[]>(() => {
    const found = this._$found();
    const names = [...new Set(found.map(({ ruleName }) => ruleName))];
    return [null, ...names].map((name) => {
      const alerts = found.filter(({ ruleName }) => name === null || ruleName === name);
      return {
        name,
        label: name ?? this.labels.all,
        color: this._$colors().get(name ?? '') ?? '',
        total: alerts.length,
        unseen: alerts.filter(({ isSeen }) => !isSeen).length,
      };
    });
  });
  /** all of them while the chosen folder has nothing to show */
  public readonly $folder = computed(() => {
    const { alertFolder } = this._store.$state();
    return this.$folders().some(({ name }) => name === alertFolder) ? alertFolder : null;
  });
  public readonly $sort = computed(() => this._store.$state().alertSort);
  public readonly $alerts = computed(() => {
    const folder = this.$folder();
    const { key, isDescending } = this.$sort();
    const alerts = this._$found().filter(({ ruleName }) => folder === null || ruleName === folder);
    if (key === 'time') {
      /* they are loaded newest first */
      return isDescending ? alerts : [...alerts].reverse();
    }
    const textOf: Record<Exclude<AlertSortKey, 'time'>, (alert: Alert) => string | undefined> = {
      alert: ({ ruleName }) => ruleName,
      user: (alert) => this.senderOf(alert)?.name,
      app: ({ chatId }) => this.chatsStore.chatById(chatId)?.app.name,
      chat: ({ chatId }) => this.chatsStore.chatById(chatId)?.title,
    };
    return sortByText(alerts, (alert) => textOf[key](alert) ?? '', isDescending);
  });
  /** the search and these sorts go by the sender or the chat, which come with each alert's message */
  private readonly _$isAllNeeded = computed(
    () => !!this.$searchTerm().trim() || !['alert', 'time'].includes(this.$sort().key),
  );
  public readonly $rows = computed(() => this.$alerts().slice(0, this._$rowCount()));
  public readonly $isAnyUnseen = computed(() => this.$alerts().some(({ isSeen }) => !isSeen));
  public readonly $selected = computed(() => this.$alerts().find((alert) => alert.id === this._$selectedId()) ?? null);
  public readonly $selectedMatch = computed(() => this.alertsStore.matches()[this._$selectedId() ?? ''] ?? null);
  public readonly $isLoading = computed(() => ['init', 'loading'].includes(this.alertsStore.callState() as string));
  /** nothing to show yet; an empty list says something else when there are no rules, so it waits for them too */
  public readonly $isWaiting = computed(
    () =>
      !this.$isFailed() &&
      (this.$isLoading() || ['init', 'loading'].includes(this.alertRulesStore.callState() as string)),
  );
  public readonly $isAnyActive = computed(() => this.alertRulesStore.rules().some((rule) => rule.isActive));
  public readonly $isFailed = computed(() => typeof this.alertsStore.callState() === 'object');
  /** alerts, or the messages of some, are still being loaded */
  private readonly _$isIncomplete = computed(
    () => this.alertsStore.hasMore() || this.alertsStore.alerts().some(({ id }) => !(id in this.alertsStore.matches())),
  );
  /** more may still be found */
  public readonly $isSearching = computed(() => !!this.$searchTerm().trim() && this._$isIncomplete());
  /** rows may still change places */
  public readonly $isSorting = computed(() => this._$isAllNeeded() && this._$isIncomplete());

  constructor() {
    /* the messages of the rows on screen; some searches and sorts need all of them */
    effect(() => {
      const alerts = this._$isAllNeeded() ? this.alertsStore.alerts() : this.$rows();
      untracked(() => void this.alertsStore.findMatches(alerts));
    });
    effect(() => {
      this.$folder();
      this.$searchTerm();
      this.$isOnlyUnseen();
      this.$sort();
      untracked(() => this._$rowCount.set(ALERT_ROWS_STEP));
      this._element.nativeElement.querySelector('.alerts-body')?.scrollTo({ top: 0 });
    });
    this.reload();
    void this.alertRulesStore.load();
  }

  public reload(): void {
    void this.alertsStore.refresh(true);
  }

  /** an alert whose message was not found still leads to its chat */
  public pick({ id, chatId }: Alert): void {
    if (this.alertsStore.matches()[id]) {
      this.select(id);
      return;
    }
    this._store.dispatch({
      type: 'OPEN_ALERT_MESSAGE',
      appId: this.chatsStore.chatById(chatId)?.appId,
      chatId,
      msgId: null,
    });
  }

  public select(alertId: string | null): void {
    this._$selectedId.set(alertId);
    /* the rows change their height when the message opens beside them; the arrow keys go on from the open one */
    afterNextRender(
      () => {
        const row = this._element.nativeElement.querySelector('.alert-row.is-selected');
        row?.scrollIntoView({ block: 'nearest' });
        row?.querySelector<HTMLElement>('.alert-line')?.focus({ preventScroll: true });
      },
      { injector: this._injector },
    );
  }

  public openFolder(alertFolder: string | null): void {
    this.select(null);
    this._store.dispatch({ type: 'SET', alertFolder });
  }

  public sort(alertSort: AlertSort): void {
    this._store.dispatch({ type: 'SET', alertSort });
  }

  public toggleOnlyUnseen(): void {
    this._$keptIds.set([]);
    this.$isOnlyUnseen.update((isOnlyUnseen) => !isOnlyUnseen);
  }

  public setSeen(alerts: Alert[], isSeen: boolean): void {
    const ids = alerts.map(({ id }) => id);
    this._$keptIds.update((keptIds) => [...keptIds, ...ids]);
    void this.alertsStore.setSeen(ids, isSeen);
  }

  /** while a message is open: up and down to the one before and after it, Escape closes it */
  public onKeydown(event: KeyboardEvent): void {
    const isTyping = (event.target as HTMLElement).matches?.('input, textarea, select');
    if (!this.$selected() || isTyping || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (event.key === 'Escape') {
      this.select(null);
    }
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      this._step(event.key === 'ArrowDown' ? 1 : -1);
    }
  }

  public openRules(alertsView: AlertsView): void {
    this._store.dispatch({ type: 'SET', alertsView, alertRuleId: null });
  }

  public onScroll(event: Event): void {
    const { scrollHeight, scrollTop, clientHeight } = event.target as HTMLElement;
    if (
      scrollHeight - scrollTop - clientHeight < ALERT_ROWS_END_DISTANCE &&
      this._$rowCount() < this.$alerts().length
    ) {
      this._$rowCount.update((count) => count + ALERT_ROWS_STEP);
    }
  }

  /** known once the alert's message was found */
  public senderOf({ id }: Alert): Person | undefined {
    return this._usersStore.userOrPerson(this.alertsStore.matches()[id]?.message.sender ?? '');
  }

  /** alerts whose message was not found have nothing to open here */
  private _step(offset: number): void {
    const openable = this.$rows().filter(({ id }) => this.alertsStore.matches()[id]);
    const next = openable[openable.findIndex(({ id }) => id === this._$selectedId()) + offset];
    if (next) {
      this.select(next.id);
    }
  }

  /** the texts the alert's row shows, as it shows them (`AlertRowComponent`); not the time */
  private _rowTexts(alert: Alert): (string | null | undefined)[] {
    const sender = this.senderOf(alert),
      chat = this.chatsStore.chatById(alert.chatId),
      match = this.alertsStore.matches()[alert.id];
    return [
      alert.ruleName,
      sender?.name,
      sender?.originalName,
      chat?.app.name,
      chat?.title,
      match ? describe(match.message) : match === null ? this.labels.missingMessage : null,
    ];
  }
}
