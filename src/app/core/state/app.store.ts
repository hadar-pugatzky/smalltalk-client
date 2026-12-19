import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { TIME_ZONE, timeZoneLabel, timeZoneState } from '../domain/time-zone.util';
import { appHas } from '../domain/app-scope.util';
import { readLocalStorage, writeLocalStorage } from '../domain/local-storage.util';
import { emptyFilters, emptyModes } from '../domain/facets.util';
import { decodeQuery, defaultQuery, encodeQuery, textQuery } from '../domain/query.engine';
import { decodeUrlJson, encodeUrlJson, readHashParams } from '../domain/url-state.util';
import { ComplexSearchFilters, ComplexSearchModes } from '../types/facets.types';
import { DateRange } from '../types/chat.types';
import { toAppIds } from '../domain/search.util';
import { SearchStore } from './search.store';
import { PermissionsStore } from './permissions.store';
import { dateRangeLabel, defaultDateRange } from '../domain/date-range.util';
import { Query } from '../types/query.types';
import { ResultsSearchType, SearchQuery } from '../types/search.types';
import { QueueModel } from '../domain/queues.model';
import { ToastService } from '../services/toast.service';
import { Chat, ChatSummary, Message, Notification, Person, TimeZoneSetting } from '../types/chat.types';
import { QUEUE_COLORS } from '../consts/saved-searches.consts';
import { SavedSearch } from '../types/saved-searches.types';
import { SavedSearchesStore } from './saved-searches.store';
import { AlertsStore } from './alerts.store';
import { QueuesStore } from './queues.store';
import { AppsStore } from './apps.store';
import { UsersStore } from './users.store';
import { ChatsStore } from './chats.store';
import { MessagesStore } from './messages.store';
import { ScopeChatsStore } from './scope-chats.store';
import { temporaryId } from './remote-collection.feature';
import { Action, AppState, Page, PaneWidths } from '../types/app.types';
import { CLOSED_CHAT, FILTERS_VARIANT, URL_PAGES } from '../consts/app.consts';

/**
 * Global application store — the prototype's `App` state + `dispatch`,
 * kept as one reducer-style action vocabulary so every view (and the DOM-level
 * keyboard / tour engines) talks to the app the same way.
 */
@Injectable({ providedIn: 'root' })
export class AppStore {
  private _toast = inject(ToastService);
  private _searchStore = inject(SearchStore);
  private _permissionsStore = inject(PermissionsStore);
  private _savedSearchesStore = inject(SavedSearchesStore);
  private _alertsStore = inject(AlertsStore);
  private _queuesStore = inject(QueuesStore);
  private _appsStore = inject(AppsStore);
  private _usersStore = inject(UsersStore);
  private _chatsStore = inject(ChatsStore);
  private _messagesStore = inject(MessagesStore);
  private _scopeChatsStore = inject(ScopeChatsStore);

  public readonly $state = signal<AppState>(null as any);

  /* ----- layout state (not part of shareable app state) ----- */
  public readonly $userOpen = signal(true);
  public readonly $chatOpen = signal(true);
  public readonly $resultsOpen = signal(true);
  public readonly $filtersOpen = signal(false);
  public readonly $paneWidths = signal<PaneWidths>({
    users: 290,
    chat: 340,
    results: 300,
    filters: 334,
    ...readLocalStorage('st.paneWidths', {}),
  });
  public readonly $notifications = signal<Notification[]>([]);
  public readonly $reload = signal(0);
  /** counts finished complex / general search runs, so the results header can show that it reloaded */
  public readonly $resultsRunCount = signal(0);
  /** filters actually applied to the results (the sidebar edits a draft until "apply") */
  public readonly $complexSearchApplied = signal<{ filters: ComplexSearchFilters; modes: ComplexSearchModes } | null>(
    null,
  );

  /* ----- derived ----- */
  /** the active complex / general search's results (from `SearchStore`), in the shape the result views use */
  public readonly $complexSearchRun = computed(() => this._searchStore.ranQuery());
  /** how many messages the active complex / general search matches in all (more than are loaded while paging) */
  public readonly $complexSearchTotal = computed(() => this._searchStore.resultsTotal());
  public readonly $complexSearchOn = computed(() => !!(this.$complexSearchRun() && FILTERS_VARIANT === 'sidebar'));
  /** state as seen by results/conversation: with the applied (not draft) filters */
  public readonly $appliedState = computed<AppState>(() => {
    const appState = this.$state(),
      applied = this.$complexSearchApplied();
    return applied
      ? { ...appState, complexSearchFilters: applied.filters, complexSearchModes: applied.modes }
      : appState;
  });
  /** visible chats: app + selected target (a target must be picked) */
  /** the picked user's chats in the app scope and range (`ChatsStore`, loaded by an effect in the constructor) */
  public readonly $visibleChats = computed<ChatSummary[]>(() =>
    this.$state()?.subjectId ? this._chatsStore.chats() : [],
  );
  /** the open chat: its summary plus the pages of messages and the files loaded so far */
  public readonly $activeChat = computed<Chat | null>(() => {
    const chatId = this.$state()?.activeChat;
    const summary = chatId ? this._chatsStore.chatById(chatId) : undefined;
    return summary && chatId
      ? { ...summary, days: this._messagesStore.days(chatId), gallery: this._messagesStore.gallery(chatId) }
      : null;
  });

  /** The picked user when they are in the chat, else nobody (opening a chat of someone else clears the pick). */
  private _ownerFor(chatId: string): string | null {
    const subjectId = this.$state()?.subjectId ?? null;
    const chat = this._chatsStore.chatById(chatId) ?? this._scopeChatsStore.chatById(chatId);
    return subjectId && chat?.participants.includes(subjectId) ? subjectId : null;
  }

  /** After a range change the picked user stays only when they still have a chat in it. */
  private async _dropSubjectOutsideRange(range: DateRange): Promise<void> {
    await this._scopeChatsStore.load(this.$state().appId, range);
    const { subjectId, range: currentRange } = this.$state();
    const isStale = currentRange !== range || this._scopeChatsStore.callState() !== 'loaded';
    if (!subjectId || isStale || this._scopeChatsStore.chats().some((chat) => chat.participants.includes(subjectId))) {
      return;
    }
    writeLocalStorage('st.subject', null);
    this.set({ ...CLOSED_CHAT, subjectId: null });
  }

  private async _openChat(chatId: string, ownerId: string | null, aroundMessageId?: string): Promise<void> {
    if (!this._chatsStore.chatById(chatId)) {
      const chat = await this._chatsStore.loadOne(chatId, ownerId ?? undefined);
      if (!chat) {
        if (this.$state().activeChat === chatId) {
          this.set({ ...CLOSED_CHAT, deepLinkMessageId: null });
        }
        return;
      }
    }
    await this._messagesStore.open(chatId, ownerId, aroundMessageId);
  }

  /** call once the startup data is loaded (see BootService) */
  public init(): void {
    const storedDefaultApp = readLocalStorage('st.defaultApp', 'none');
    const savedDefaultApp = this._permissionsStore.canUseAppScope(storedDefaultApp) ? storedDefaultApp : 'none';
    const savedTimeZone = readLocalStorage<TimeZoneSetting>('st.timeZone', { mode: 'zone', zone: 'il', offset: 3 });
    const savedSubjectId = readLocalStorage<string | null>('st.subject', null);
    const savedPinnedChatIds = readLocalStorage<string[]>('st.pinnedChatIds', []);
    const savedPinnedUserIds = readLocalStorage<string[]>('st.pinnedUserIds', []);
    const hashParams = readHashParams(location.hash || '');
    const hashRange: DateRange =
      hashParams['from'] || hashParams['to']
        ? { from: hashParams['from'] || null, to: hashParams['to'] || null, preset: hashParams['preset'] || undefined }
        : defaultDateRange();
    const hashPage = URL_PAGES.includes(hashParams['page'] as Page) ? (hashParams['page'] as Page) : 'chats';
    /* checked against the server once the store is up (see the open-chat effect) */
    const hashParamChat = hashParams['c'] || null;
    const hashParamSubject = hashParams['u'] && this._usersStore.userOrPerson(hashParams['u']) ? hashParams['u'] : null;
    timeZoneState.offset = savedTimeZone.offset;
    this.$state.set({
      page: hashPage,
      /* a link to an app the user may not see falls back to the default app */
      appId:
        hashParams['app'] && this._permissionsStore.canUseAppScope(hashParams['app'])
          ? hashParams['app']
          : savedDefaultApp,
      defaultApp: savedDefaultApp,
      /* off by default: a loaded saved search just runs; the builder opens from the top bar or the profile setting */
      complexSearchAutoOpen: readLocalStorage('st.complexSearchAutoOpen', false),
      usersAutoCollapse: readLocalStorage('st.usersAutoCollapse', true),
      smartSummaryDays: readLocalStorage('st.smartSummaryDays', 2),
      smartSummaryNavigation: null,
      timeZone: savedTimeZone,
      queuePanel: null,
      queueFocus: null,
      newAlertFor: null,
      complexQuery: null,
      complexSearchOpen: false,
      complexSearchKey: 0,
      complexSearchEditId: null,
      complexSearchFilters: emptyFilters(),
      complexSearchModes: emptyModes(),
      complexSearchSort: 'hits',
      range: hashRange,
      globalSearch: '',
      usersSearch: hashParams['us'] || '',
      activeChat: hashParamChat,
      subjectId:
        hashParamSubject || (savedSubjectId && this._usersStore.userOrPerson(savedSubjectId) ? savedSubjectId : null),
      detailsOpen: false,
      detailsWide: false,
      chatSearchOpen: !!(hashParamChat && hashParams['cs']),
      translationOn: false,
      translationTimerId: null,
      markedMessageId: null,
      viewer: null,
      pendingScroll: hashParamChat && hashParams['m'] ? hashParams['m'] : null,
      deepLinkMessageId: hashParamChat && hashParams['m'] ? hashParams['m'] : null,
      wallpaper: true,
      pinnedChatIds: Array.isArray(savedPinnedChatIds) ? savedPinnedChatIds : [],
      pinnedUserIds: Array.isArray(savedPinnedUserIds) ? savedPinnedUserIds : [],
    });
    this.$complexSearchApplied.set({
      filters: this.$state().complexSearchFilters,
      modes: this.$state().complexSearchModes,
    });
    this._searchStore.setDateRange(hashRange, false);
    if (hashParams['ls']) {
      this.setListSearch(hashParams['ls']);
    }
    if (hashParamChat && hashParams['cs']) {
      this.setChatSearch(hashParams['cs']);
    }

    void this._restoreResultsFromHash(hashParams);
  }

  /** a shared link (`gs=` general text or `q=` complex query, with `rf=` filters and `sort=`) runs on load */
  private async _restoreResultsFromHash(hashParams: Record<string, string>): Promise<void> {
    /* the general search needs an app scope: with none (or a forbidden app in the link) it does not run */
    const generalText = this.$state().appId === 'none' ? '' : (hashParams['gs'] || '').trim();
    const complexQuery = generalText ? null : hashParams['q'] ? decodeQuery(hashParams['q']) : null;
    if (!generalText && !complexQuery) {
      return;
    }
    /* `@name` in the text is matched against the people of the scope, so they come first */
    await this._scopeChatsStore.load(this.$state().appId, this.$state().range);
    /* older links kept the filters and sort inside q= */
    const legacy = complexQuery?.viewState || {};
    const resultsFilters = decodeUrlJson<{ filters: ComplexSearchFilters; modes: ComplexSearchModes }>(
      hashParams['rf'],
    );
    const filters = { ...emptyFilters(), ...(resultsFilters?.filters || legacy.filters || {}) };
    const modes = { ...emptyModes(), ...(resultsFilters?.modes || legacy.modes || {}) };
    if (generalText) {
      this._runResults(
        'generalSearch',
        textQuery(generalText, this.$state().appId),
        (total) => 'החיפוש מהקישור הורץ · ' + total + ' הודעות תואמות',
        'link',
        generalText,
      );
    } else if (complexQuery) {
      this._runResults(
        'complexSearch',
        complexQuery,
        (total) => 'החיפוש מהקישור הורץ · ' + total + ' הודעות תואמות',
        'link',
      );
    }
    this.$state.update((appState) => ({
      ...appState,
      globalSearch: generalText,
      complexQuery: complexQuery || appState.complexQuery,
      complexSearchOpen: hashParams['cw'] === '1',
      complexSearchKey: appState.complexSearchKey + 1,
      complexSearchFilters: filters,
      complexSearchModes: modes,
      complexSearchSort: hashParams['sort'] || legacy.sort || 'hits',
    }));
    this.$complexSearchApplied.set({ filters, modes });
    this.$resultsOpen.set(true);
    this.$filtersOpen.set(false);
  }

  /** last values the constructor's effects reacted to */
  /* undefined until the first run, so the first value always counts as a change */
  private _last: {
    ranQuery: SearchQuery | null | undefined;
    subjectId: string | null | undefined;
    appId: string | undefined;
  } = {
    ranQuery: undefined,
    subjectId: undefined,
    appId: undefined,
  };
  constructor() {
    /* applied filters follow the draft while the filter pane is closed, and reset on every new run */
    effect(() => {
      const appState = this.$state();
      if (!appState) {
        return;
      }
      const isFiltersOpen = this.$filtersOpen();
      appState.complexSearchFilters;
      appState.complexSearchModes;
      if (!isFiltersOpen) {
        untracked(() =>
          this.$complexSearchApplied.set({
            filters: appState.complexSearchFilters,
            modes: appState.complexSearchModes,
          }),
        );
      }
    });
    effect(() => {
      const appState = this.$state();
      const activeType = this._searchStore.activeResultsType();
      const runQuery = activeType ? this._searchStore.searchMapper()[activeType].query : null;
      if (!appState) {
        return;
      }
      if (runQuery !== this._last.ranQuery) {
        this._last.ranQuery = runQuery;
        untracked(() => {
          this.$complexSearchApplied.set({
            filters: appState.complexSearchFilters,
            modes: appState.complexSearchModes,
          });
          if (runQuery) {
            this.$resultsOpen.set(true);
            this.$filtersOpen.set(false);
          }
        });
      }
    });
    /* every chat in the app scope and range, for the search pickers and the keyboard / tour engines */
    effect(() => {
      const appState = this.$state();
      if (!appState) {
        return;
      }
      const { appId, range } = appState;
      untracked(() => void this._scopeChatsStore.load(appId, range));
    });
    /* the picked user's chats, for the app scope and range */
    effect(() => {
      const appState = this.$state();
      if (!appState?.subjectId) {
        return;
      }
      const query = { userId: appState.subjectId, appScope: appState.appId, range: appState.range };
      untracked(() => void this._chatsStore.loadList(query));
    });
    /* the open chat: its summary (a missing or forbidden one closes, `c` and `m` leave the URL), then its messages
       with the picked user as "me", around the linked message when there is one */
    effect(() => {
      const appState = this.$state();
      const chatId = appState?.activeChat;
      if (!chatId) {
        return;
      }
      const ownerId = appState.subjectId ?? null;
      const aroundMessageId =
        appState.pendingScroll || appState.markedMessageId || appState.deepLinkMessageId || undefined;
      untracked(() => void this._openChat(chatId, ownerId, aroundMessageId));
    });
    /* picking a user makes them "me" in their chats and re-opens the chats column */
    effect(() => {
      const appState = this.$state();
      if (!appState) {
        return;
      }
      if (appState.subjectId !== this._last.subjectId) {
        this._last.subjectId = appState.subjectId;
        if (appState.subjectId) {
          untracked(() => this.$chatOpen.set(true));
        }
      }
    });
    /* a typed search belongs to its contact / chat: picking another one (or none) clears it */
    effect(() => {
      const appState = this.$state();
      const searchMapper = this._searchStore.searchMapper();
      if (!appState) {
        return;
      }
      const combinedQuery = searchMapper.combinedSearchQuery.query;
      const chatQuery = searchMapper.chatSearch.query;
      untracked(() => {
        if (combinedQuery && combinedQuery.contactId !== appState.subjectId) {
          this._searchStore.clear('combinedSearchQuery');
        }
        if (chatQuery && (chatQuery.chatId !== appState.activeChat || !appState.chatSearchOpen)) {
          this._searchStore.clear('chatSearch');
        }
      });
    });
    /* the URL holds everything needed to open the same view elsewhere: it is rebuilt from state on every change */
    effect(() => {
      const appState = this.$state();
      const searchMapper = this._searchStore.searchMapper();
      const activeType = this._searchStore.activeResultsType();
      const listSearch = this._searchStore.combinedSearchText();
      const chatSearch = this._searchStore.chatSearchText();
      const applied = this.$complexSearchApplied();
      if (!appState) {
        return;
      }
      const parts: string[] = [];
      const add = (key: string, value: string | null | undefined, isEncoded = false) => {
        if (value) {
          parts.push(key + '=' + (isEncoded ? value : encodeURIComponent(value)));
        }
      };
      const complexQuery = activeType === 'complexSearch' ? searchMapper.complexSearch.query?.complexQuery : null;
      add('q', complexQuery ? encodeQuery(complexQuery) : '', true);
      add('gs', activeType === 'generalSearch' ? searchMapper.generalSearch.query?.text : '');
      if (activeType) {
        const filters = applied?.filters || emptyFilters();
        const modes = applied?.modes || emptyModes();
        const isFiltered =
          JSON.stringify(filters) !== JSON.stringify(emptyFilters()) ||
          JSON.stringify(modes) !== JSON.stringify(emptyModes());
        add('rf', isFiltered ? encodeUrlJson({ filters, modes }) : '', true);
        add('sort', appState.complexSearchSort !== 'hits' ? appState.complexSearchSort : '');
      }
      add('cw', appState.complexSearchOpen ? '1' : '');
      const defaultRange = defaultDateRange();
      const isDefaultRange = appState.range.from === defaultRange.from && appState.range.to === defaultRange.to;
      if (!isDefaultRange) {
        add('from', appState.range.from);
        add('to', appState.range.to);
        add('preset', appState.range.preset);
      }
      add('page', appState.page !== 'chats' ? appState.page : '');
      add('app', appState.appId !== 'none' ? appState.appId : '');
      add('u', appState.subjectId);
      add('us', appState.usersSearch);
      add('ls', listSearch);
      add('c', appState.activeChat);
      add('m', appState.activeChat ? appState.deepLinkMessageId : '');
      add('cs', appState.chatSearchOpen ? chatSearch : '');
      const hash = parts.length ? '#' + parts.join('&') : '';
      if (hash !== (location.hash || '')) {
        history.replaceState(null, '', location.pathname + location.search + hash);
      }
    });
    /* if the active chat is not in the visible app, drop it */
    effect(() => {
      const appState = this.$state();
      if (!appState || appState.appId === this._last.appId) {
        return;
      }
      this._last.appId = appState.appId;
      untracked(() => {
        if (appState.appId === 'none') {
          if (appState.subjectId || appState.activeChat) {
            this.set({ subjectId: null, activeChat: null });
          }
          return;
        }
        const chat = this.$activeChat();
        if (chat && !appHas(appState.appId, chat.appId)) {
          this.set({ activeChat: null });
        }
      });
    });
    /* keep the client-side timezone shift in sync */
    effect(() => {
      const appState = this.$state();
      if (appState) {
        timeZoneState.offset = appState.timeZone.offset;
      }
    });
  }

  /* ---------- helpers ---------- */
  /** the search under the "צ׳אטים" title: inside the picked contact's chats, in the picked apps */
  public setListSearch(text: string): void {
    const appState = this.$state();
    if (!appState.subjectId) {
      this._searchStore.clear('combinedSearchQuery');
      return;
    }
    this._searchStore.searchTyped('combinedSearchQuery', {
      text,
      contactId: appState.subjectId,
      appIds: toAppIds(appState.appId),
    });
  }
  /** find in the open chat */
  public setChatSearch(text: string): void {
    const chatId = this.$state().activeChat;
    if (!chatId) {
      this._searchStore.clear('chatSearch');
      return;
    }
    this._searchStore.searchTyped('chatSearch', { text, chatId });
  }
  /** drops the complex / general search results */
  private _clearResults(): void {
    this._searchStore.clear('complexSearch');
    this._searchStore.clear('generalSearch');
  }
  /** runs a complex / general search; `toast` turns the total into the message shown when the first page arrives */
  private _runResults(
    type: ResultsSearchType,
    query: Query,
    toast: (total: number) => string,
    icon: string,
    text = '',
  ): void {
    this._searchStore.search(type, { text, complexQuery: query, appIds: toAppIds(query.appId) }).then((page) => {
      if (page) {
        this.$resultsRunCount.update((count) => count + 1);
      }
      this.push(page ? toast(page.total) : 'החיפוש נכשל', page ? icon : 'info');
    });
  }
  public push(text: string, icon = 'check', action?: { label: string; onClick: () => void }): void {
    this._toast.push(text, icon, action);
  }
  public set(patch: Partial<AppState>): void {
    this.$state.update((appState) => ({ ...appState, ...patch }));
  }
  public setPaneWidths(pane: keyof PaneWidths, width: number): void {
    this.$paneWidths.update((paneWidths) => {
      const next = { ...paneWidths, [pane]: width };
      writeLocalStorage('st.paneWidths', next);
      return next;
    });
  }
  public setPanes(results: boolean, filters: boolean): void {
    this.$resultsOpen.set(results);
    this.$filtersOpen.set(filters);
  }
  /** revert the filter-pane draft to the applied filters */
  public revertDraft(): void {
    const applied = this.$complexSearchApplied();
    if (applied) {
      this.set({ complexSearchFilters: applied.filters, complexSearchModes: applied.modes });
    }
  }
  public applyDraft(): void {
    const appState = this.$state();
    this.$complexSearchApplied.set({ filters: appState.complexSearchFilters, modes: appState.complexSearchModes });
    this.$filtersOpen.set(false);
    this.$resultsOpen.set(true);
    this.$reload.update((count) => count + 1);
  }
  public collapsePanes(): void {
    this.$userOpen.set(false);
    this.$chatOpen.set(false);
  }
  private _reopenComplexSearchWindow(): void {
    try {
      ['st.cxwin', 'st.cxwin2'].forEach((storageKey) => {
        const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
        localStorage.setItem(storageKey, JSON.stringify({ ...saved, min: false }));
      });
    } catch {
      /* ignore */
    }
  }

  /* ---------- unified dispatch ---------- */
  public dispatch = (action: Action): void => {
    const snapshot = this.$state();
    switch (action.type) {
      case 'SET': {
        const { type, ...patch } = action;
        this.set(patch as Partial<AppState>);
        break;
      }
      case 'SET_APP':
        if (action['appId'] === snapshot.appId) {
          break;
        }
        writeLocalStorage('st.subject', null);
        this._clearResults();
        this.$state.update((appState) => ({
          ...appState,
          complexQuery: defaultQuery(action['appId']),
          complexSearchKey: appState.complexSearchKey + 1,
          complexSearchEditId: null,
          globalSearch: '',
          smartSummaryNavigation: null,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
        }));
        this.set({ ...CLOSED_CHAT, appId: action['appId'], subjectId: null });
        break;
      case 'SET_RANGE':
        this.set({ ...CLOSED_CHAT, range: action['range'] });
        void this._dropSubjectOutsideRange(action['range']);
        this._searchStore.setDateRange(action['range']);
        this.push('התאריכים עודכנו · נטענים רק משתמשים וצ׳אטים עם הודעות בטווח', 'calendar');
        break;
      case 'OPEN_CHAT':
        if (action['toggle'] && snapshot.activeChat === action['chatId']) {
          this.set({ ...CLOSED_CHAT, smartSummaryNavigation: null });
          break;
        }
        if (snapshot.usersAutoCollapse && !this.$complexSearchOn()) {
          this.$chatOpen.set(false);
        }
        this.set({
          activeChat: action['chatId'],
          chatSearchOpen: false,
          markedMessageId: null,
          translationOn: false,
          detailsWide: false,
          pendingScroll: null,
          smartSummaryNavigation:
            snapshot.smartSummaryNavigation && snapshot.smartSummaryNavigation.chatId === action['chatId']
              ? snapshot.smartSummaryNavigation
              : null,
        });
        break;
      case 'OPEN_MESSAGE':
        if (action['fromGlobal']) {
          this._clearResults();
          this._searchStore.clear('combinedSearchQuery');
          this.set({
            page: 'chats',
            complexSearchEditId: null,
            smartSummaryNavigation: null,
            complexSearchFilters: emptyFilters(),
            complexSearchModes: emptyModes(),
            complexSearchSort: 'hits',
            detailsWide: false,
          });
        }
        this.set({
          activeChat: action['chatId'],
          subjectId: this._ownerFor(action['chatId']),
          pendingScroll: action['msgId'],
          globalSearch: '',
          chatSearchOpen: !!action['query'],
          markedMessageId: action['msgId'],
        });
        if (action['query']) {
          this.setChatSearch(action['query']);
        }
        break;
      case 'OPEN_NOTIFICATION':
        this.$notifications.update((notifications) =>
          notifications.map((notification) =>
            notification.id === action['notification'].id ? { ...notification, unread: false } : notification,
          ),
        );
        this.set({
          activeChat: action['notification'].chatId,
          subjectId: this._ownerFor(action['notification'].chatId),
          pendingScroll: action['notification'].targetMessageId,
          markedMessageId: action['notification'].targetMessageId,
          chatSearchOpen: false,
        });
        this.push('נפתח מתוך התראה · ההודעה מסומנת', 'bell');
        break;
      case 'READ_ALL_NOTIFICATIONS':
        this.$notifications.update((notifications) =>
          notifications.map((notification) => ({ ...notification, unread: false })),
        );
        break;
      case 'SET_TIME_ZONE':
        timeZoneState.offset = action['timeZone'].offset;
        writeLocalStorage('st.timeZone', action['timeZone']);
        this.set({ timeZone: action['timeZone'] });
        this.push('אזור הזמן שונה ל' + timeZoneLabel(action['timeZone']) + ' · כל השעות מוצגות מחדש', 'clock');
        break;
      case 'GO_TO_SMART_SUMMARY': {
        const item = action['navigation'].items[Math.max(0, action['index'])];
        this.$state.update((appState) => ({
          ...appState,
          page: 'chats',
          activeChat: action['navigation'].chatId,
          smartSummaryNavigation: { ...action['navigation'], index: Math.max(0, action['index']), tick: Date.now() },
          pendingScroll: appState.activeChat === action['navigation'].chatId ? appState.pendingScroll : item.id,
          chatSearchOpen: false,
          detailsWide: false,
          translationOn: appState.activeChat === action['navigation'].chatId ? appState.translationOn : false,
        }));
        break;
      }
      case 'STEP_SMART_SUMMARY':
        this.$state.update((appState) => {
          const summaryNavigation = appState.smartSummaryNavigation;
          if (!summaryNavigation) {
            return appState;
          }
          const nextIndex =
            (summaryNavigation.index + action['step'] + summaryNavigation.items.length) %
            summaryNavigation.items.length;
          return { ...appState, smartSummaryNavigation: { ...summaryNavigation, index: nextIndex, tick: Date.now() } };
        });
        break;
      case 'CLOSE_SMART_SUMMARY':
        this.set({ smartSummaryNavigation: null });
        break;
      case 'SET_SMART_SUMMARY_DAYS':
        writeLocalStorage('st.smartSummaryDays', action['days']);
        this.set({ smartSummaryDays: action['days'] });
        break;
      case 'SET_USERS_AUTO_COLLAPSE':
        writeLocalStorage('st.usersAutoCollapse', action['on']);
        this.set({ usersAutoCollapse: action['on'] });
        break;
      case 'SET_COMPLEX_SEARCH_AUTO_OPEN':
        writeLocalStorage('st.complexSearchAutoOpen', action['on']);
        this.set({ complexSearchAutoOpen: action['on'] });
        break;
      case 'SET_DEFAULT_APP':
        writeLocalStorage('st.defaultApp', action['appId']);
        this.set({ defaultApp: action['appId'], appId: action['appId'] });
        this.push(
          'ברירת המחדל עודכנה · ' + this._appsStore.appById(action['appId'])?.name + ' ייטען בכל כניסה',
          'check',
        );
        break;
      case 'SAVE_SEARCH': {
        const newSearch: SavedSearch = {
          id: temporaryId(),
          pinned: false,
          created: 'היום',
          lastRun: 'עכשיו',
          hits: 0,
          contacts: [],
          rooms: [],
          ...action['search'],
        };
        if (action['keepEdit'] !== false) {
          this.set({ complexSearchEditId: newSearch.id });
        }
        this.push('החיפוש “' + newSearch.name + '” נשמר בפרופיל', 'star');
        /* the window keeps editing the saved search under its server id */
        void this._savedSearchesStore.add(newSearch).then((saved) => {
          if (this.$state().complexSearchEditId === newSearch.id) {
            this.set({ complexSearchEditId: saved ? saved.id : null });
          }
        });
        break;
      }
      case 'UPDATE_SEARCH':
        void this._savedSearchesStore.update(action['id'], action['patch']);
        this.push('החיפוש “' + (action['patch'].name || '') + '” עודכן', 'save');
        break;
      case 'EDIT_SEARCH': {
        const query = {
          appId: action['search'].appId,
          contacts: action['search'].contacts || [],
          rooms: action['search'].rooms || [],
          tree: action['search'].tree,
          name: action['search'].name,
        };
        this._reopenComplexSearchWindow();
        this.$state.update((appState) => ({
          ...appState,
          page: 'chats',
          complexQuery: query,
          complexSearchOpen: true,
          complexSearchKey: appState.complexSearchKey + 1,
          complexSearchEditId: this._savedSearchesStore
            .mine()
            .some((savedSearch) => savedSearch.id === action['search'].id)
            ? action['search'].id
            : null,
        }));
        this.push('“' + action['search'].name + '” נפתח לעריכה בחלון החיפוש המורכב', 'filter');
        break;
      }
      case 'RENAME_SEARCH':
        void this._savedSearchesStore.update(action['id'], { name: action['name'] });
        break;
      case 'PIN_SEARCH': {
        const pinTarget = this._savedSearchesStore.entityMap()[action['id']];
        if (pinTarget) {
          void this._savedSearchesStore.update(pinTarget.id, { pinned: !pinTarget.pinned });
        }
        break;
      }
      case 'DUPLICATE_SEARCH': {
        const isExisting = !!action['search'];
        const source = action['search'] || this._savedSearchesStore.entityMap()[action['id']];
        if (!source) {
          break;
        }
        const { owner, shared, mine, subscriberCount, ...base } = source;
        void this._savedSearchesStore.add({
          ...base,
          id: temporaryId(),
          name: isExisting ? source.name : source.name + ' — עותק',
          pinned: false,
          created: 'היום',
          lastRun: '—',
        });
        this.push(isExisting ? '“' + source.name + '” שוכפל לחיפושים שלי' : 'החיפוש שוכפל', 'copy');
        break;
      }
      case 'DELETE_SEARCH':
        /* the server also deletes the search's alerts and queues */
        void this._savedSearchesStore.remove(action['id']).then(() => {
          void this._alertsStore.load();
          void this._queuesStore.load();
        });
        this.push('החיפוש השמור נמחק');
        break;
      case 'TOGGLE_PIN_CHAT': {
        const chat = this._chatsStore.chatById(action['chatId']),
          isOn = snapshot.pinnedChatIds.includes(action['chatId']);
        const next = isOn
          ? snapshot.pinnedChatIds.filter((id) => id !== action['chatId'])
          : [action['chatId'], ...snapshot.pinnedChatIds];
        writeLocalStorage('st.pinnedChatIds', next);
        this.set({ pinnedChatIds: next });
        this.push(
          isOn
            ? 'ההצמדה בוטלה · “' + (chat ? chat.title : '') + '” חוזר למקומו לפי זמן'
            : '“' + (chat ? chat.title : '') + '” הוצמד · יופיע ראשון ברשימה',
          'pin',
        );
        break;
      }
      case 'TOGGLE_PIN_USER': {
        const subject = this._usersStore.userOrPerson(action['id']),
          isOn = snapshot.pinnedUserIds.includes(action['id']);
        const next = isOn
          ? snapshot.pinnedUserIds.filter((id) => id !== action['id'])
          : [action['id'], ...snapshot.pinnedUserIds];
        writeLocalStorage('st.pinnedUserIds', next);
        this.set({ pinnedUserIds: next });
        this.push(
          isOn
            ? 'ההצמדה בוטלה · ' + (subject ? subject.name : '')
            : (subject ? subject.name : '') + ' הוצמד · יופיע ראשון ברשימת המשתמשים',
          'pin',
        );
        break;
      }
      case 'PICK_SUBJECT': {
        const subject = this._usersStore.userOrPerson(action['id']);
        if (!subject) {
          break;
        }
        if (action['toggle'] && snapshot.subjectId === action['id']) {
          writeLocalStorage('st.subject', null);
          this.set({ ...CLOSED_CHAT, subjectId: null });
          this.push('הבחירה במשתמש ' + subject.name + ' בוטלה', 'user');
          break;
        }
        writeLocalStorage('st.subject', action['id']);
        if (snapshot.usersAutoCollapse) {
          this.$userOpen.set(false);
        }
        this.set({ ...CLOSED_CHAT, subjectId: action['id'] });
        /* the users column counts only the chats in the app scope and range; someone not in it shows no count */
        const user = this._usersStore.userById(action['id']);
        this.push('נבחר המשתמש ' + subject.name + (user ? ' · ' + user.nChats + ' צ׳אטים נטענו' : ''), 'user');
        break;
      }
      case 'RESET_ALL':
        writeLocalStorage('st.subject', null);
        this._clearResults();
        this.set({
          ...CLOSED_CHAT,
          page: 'chats',
          appId: 'none',
          subjectId: null,
          smartSummaryNavigation: null,
          complexQuery: null,
          complexSearchOpen: false,
          complexSearchKey: snapshot.complexSearchKey + 1,
          complexSearchEditId: null,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
          globalSearch: '',
          usersSearch: '',
          deepLinkMessageId: null,
        });
        this.$complexSearchApplied.set({
          filters: this.$state().complexSearchFilters,
          modes: this.$state().complexSearchModes,
        });
        // a full reset starts over: the users and chats columns open again, as on startup
        this.$userOpen.set(true);
        this.$chatOpen.set(true);
        break;
      case 'CLEAR_SUBJECT':
        writeLocalStorage('st.subject', null);
        this.set({
          subjectId: null,
          activeChat: null,
          detailsOpen: false,
          markedMessageId: null,
          pendingScroll: null,
        });
        break;
      case 'OPEN_COMPLEX_SEARCH':
        this._reopenComplexSearchWindow();
        this.$state.update((appState) => ({
          ...appState,
          page: 'chats',
          complexSearchOpen: true,
          /* "edit query" on general-search results opens that query in the window */
          complexQuery: action['complexQuery'] || appState.complexQuery || defaultQuery(appState.appId),
          complexSearchKey: appState.complexSearchKey + 1,
        }));
        break;
      case 'CLOSE_COMPLEX_SEARCH':
        this.set({ complexSearchOpen: false });
        break;
      case 'RUN_COMPLEX_SEARCH': {
        const query = action['complexQuery'] || snapshot.complexQuery || defaultQuery(snapshot.appId);
        const isSwitched = query.appId && query.appId !== snapshot.appId;
        this._runResults(
          'complexSearch',
          query,
          (total) =>
            total +
            ' הודעות תואמות · התוצאות מוצגות ברשימת הצ׳אטים' +
            (isSwitched ? ' · עברנו ל' + (this._appsStore.appById(query.appId)?.name ?? query.appId) : ''),
          'filter',
        );
        this.set({
          complexQuery: query,
          page: 'chats',
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
          ...(isSwitched ? { appId: query.appId } : {}),
        });
        break;
      }
      case 'TOGGLE_COMPLEX_SEARCH_FILTER':
        this.$state.update((appState) => {
          const current: string[] = (appState.complexSearchFilters || emptyFilters())[action['category']] || [];
          const next = current.includes(action['value'])
            ? current.filter((value) => value !== action['value'])
            : [...current, action['value']];
          const filters = { ...(appState.complexSearchFilters || emptyFilters()), [action['category']]: next };
          return { ...appState, complexSearchFilters: filters };
        });
        break;
      case 'SET_COMPLEX_SEARCH_PERIOD':
        this.$state.update((appState) => {
          const filters = { ...emptyFilters(), ...(appState.complexSearchFilters || {}), period: action['period'] };
          return { ...appState, complexSearchFilters: filters };
        });
        break;
      case 'SET_COMPLEX_SEARCH_MODE':
        this.$state.update((appState) => {
          const modes = { ...(appState.complexSearchModes || emptyModes()), [action['category']]: action['mode'] };
          return { ...appState, complexSearchModes: modes };
        });
        break;
      case 'SET_COMPLEX_SEARCH_SORT':
        this.$state.update((appState) => {
          return { ...appState, complexSearchSort: action['sort'] };
        });
        break;
      case 'CLEAR_COMPLEX_SEARCH_FILTERS':
        this.$state.update((appState) => {
          return { ...appState, complexSearchFilters: emptyFilters(), complexSearchModes: emptyModes() };
        });
        break;
      case 'RUN_TEXT': {
        const text = (action['text'] || '').trim();
        /* the general search needs an app scope */
        if (!text || snapshot.appId === 'none') {
          break;
        }
        const query = textQuery(text, snapshot.appId);
        this._runResults(
          'generalSearch',
          query,
          (total) => total + ' הודעות תואמות “' + text + '” · התוצאות ברשימת הצ׳אטים',
          'search',
          text,
        );
        this.set({
          page: 'chats',
          globalSearch: text,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
        });
        break;
      }
      case 'OPEN_COMPLEX_SEARCH_MESSAGE': {
        const text = (action['text'] || '').trim();
        if (!text) {
          break;
        }
        const query = textQuery(text, snapshot.appId);
        this._runResults(
          'generalSearch',
          query,
          (total) => total + ' הודעות תואמות “' + text + '” · נווט בין ההתאמות בצ׳אט',
          'filter',
          text,
        );
        this.set({
          page: 'chats',
          globalSearch: text,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
          activeChat: action['chatId'],
          subjectId: this._ownerFor(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: action['msgId'],
          chatSearchOpen: false,
          detailsWide: false,
        });
        break;
      }
      case 'DETACH_SEARCH':
        this.set({ complexSearchEditId: null });
        this.push('העריכה נותקה — התנאים נשארו כחיפוש לא שמור', 'filter');
        break;
      case 'NEW_COMPLEX_SEARCH':
        this._clearResults();
        this.$state.update((appState) => ({
          ...appState,
          page: 'chats',
          complexSearchOpen: true,
          complexSearchEditId: null,
          complexQuery: defaultQuery(appState.appId),
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
        }));
        this.push('חיפוש חדש — הכל נוקה', 'reset');
        break;
      case 'CLEAR_COMPLEX_SEARCH':
        this._clearResults();
        this.set({ complexSearchFilters: emptyFilters(), complexSearchModes: emptyModes() });
        break;
      case 'OPEN_COMPLEX_SEARCH_CHAT':
        this.set({
          page: 'chats',
          activeChat: action['chatId'],
          subjectId: this._ownerFor(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: null,
          chatSearchOpen: false,
          detailsWide: false,
          globalSearch: '',
        });
        break;
      case 'LOAD_SEARCH': {
        /* run it under its own apps, like a complex search run by hand; switch the app picker to them
           (the current scope only when the user may not see one of them) */
        const savedAppId: string = action['search'].appId;
        const appId = savedAppId && this._permissionsStore.canUseAppScope(savedAppId) ? savedAppId : snapshot.appId;
        const isSwitched = appId !== snapshot.appId;
        const query = {
          appId,
          contacts: action['search'].contacts || [],
          rooms: action['search'].rooms || [],
          tree: action['search'].tree,
          name: action['search'].name,
        };
        this._runResults(
          'complexSearch',
          query,
          (total) =>
            total > 0
              ? 'נטען החיפוש “' +
                action['search'].name +
                '” · ' +
                total +
                ' הודעות' +
                (isSwitched ? ' · עברנו ל' + (this._appsStore.appById(appId)?.name ?? appId) : '')
              : 'אין תוצאות ל“' + action['search'].name + '” בטווח ' + dateRangeLabel(this.$state().range),
          'filter',
        );
        this.$state.update((appState) => ({
          ...appState,
          ...(isSwitched ? { appId } : {}),
          page: 'chats',
          complexQuery: query,
          complexSearchOpen: appState.complexSearchAutoOpen ? true : appState.complexSearchOpen,
          complexSearchKey: appState.complexSearchKey + 1,
          complexSearchEditId: this._savedSearchesStore
            .mine()
            .some((savedSearch) => savedSearch.id === action['search'].id)
            ? action['search'].id
            : null,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
        }));
        break;
      }
      case 'ADD_ALERT':
        void this._alertsStore.add({ ...action['alert'], id: temporaryId() });
        this.push('ההתראה נוצרה', 'bell');
        break;
      case 'UPDATE_ALERT':
        void this._alertsStore.update(action['alert'].id, action['alert']);
        this.push('ההתראה עודכנה', 'bell');
        break;
      case 'TOGGLE_ALERT': {
        const alertTarget = this._alertsStore.entityMap()[action['id']];
        if (alertTarget) {
          void this._alertsStore.update(alertTarget.id, { active: !alertTarget.active });
        }
        break;
      }
      case 'DELETE_ALERT':
        void this._alertsStore.remove(action['id']);
        this.push('ההתראה נמחקה');
        break;
      case 'NAVIGATE_CHAT': {
        const list = this.$visibleChats();
        const index = list.findIndex((chat) => chat.id === snapshot.activeChat);
        const next = list[(index + action['dir'] + list.length) % list.length];
        if (next) {
          this.dispatch({ type: 'OPEN_CHAT', chatId: next.id });
        }
        break;
      }
      case 'TOGGLE_DETAILS':
        if (!snapshot.detailsOpen && window.innerWidth <= 1240) {
          this.$userOpen.set(false);
        }
        this.set({ detailsOpen: !snapshot.detailsOpen, detailsWide: false });
        break;
      case 'CLOSE_DETAILS':
        this.set({ detailsOpen: false, detailsWide: false });
        break;
      case 'TOGGLE_CHAT_SEARCH':
        this.set({
          chatSearchOpen: !snapshot.chatSearchOpen,
        });
        break;
      case 'OPEN_VIEWER':
        this.set({
          viewer: { chatId: action['chatId'], fileId: action['fileId'], attachment: action['attachment'] || null },
        });
        break;
      case 'CLOSE_VIEWER':
        this.set({ viewer: null });
        break;
      case 'SCROLL_TO_MESSAGE':
        this.set({
          activeChat: action['chatId'],
          subjectId: this._ownerFor(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: action['msgId'],
        });
        break;
      case 'OPEN_FROM_SEARCH':
        this.set({
          page: 'chats',
          activeChat: action['chatId'],
          subjectId: this._ownerFor(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: action['msgId'],
          chatSearchOpen: false,
        });
        this.push('נפתח מתוך חיפוש מורכב · ההודעה מסומנת', 'filter');
        break;
      case 'REQUEST_FILE':
        this.push('נשלחה בקשה לקובץ “' + action['name'] + '” · בקשה חד-כיוונית', 'request');
        break;
      case 'MARK_MESSAGE':
        this.set({ markedMessageId: snapshot.markedMessageId === action['msgId'] ? null : action['msgId'] });
        break;
      case 'TOAST':
        this.push(action['text'], action['icon'] || 'check');
        break;
      case 'MARK_QUEUE_SEEN': {
        void this._queuesStore.markSeen(action['ids'], QueueModel.now());
        this.push(
          action['ids'].length > 1
            ? action['ids'].length + ' פריטים סומנו כנראו · יצאו מהתור לכל הצוות'
            : 'סומן כנראה · יצא מהתור לכל הצוות',
          'check',
        );
        break;
      }
      case 'MARK_QUEUE_UNSEEN':
        void this._queuesStore.markUnseen(action['id']);
        this.push('הפריט הוחזר לתור', 'queue');
        break;
      case 'OPEN_QUEUE':
        this.set({
          page: 'queues',
          queueFocus: action['queueId'] ? { queueId: action['queueId'], time: Date.now() } : null,
        });
        break;
      case 'OPEN_QUEUE_MESSAGE':
        this.set({
          page: 'chats',
          activeChat: action['chatId'],
          subjectId: this._ownerFor(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: action['msgId'],
          chatSearchOpen: false,
        });
        this.push('נפתח מתוך תור · ההודעה מסומנת', 'queue');
        break;
      case 'TOGGLE_QUEUE': {
        const queues = this._queuesStore.entities();
        const existing = queues.find((queue) => queue.searchId === action['search'].id);
        if (existing && !existing.mine) {
          this.push('רק מי שיצר את התור יכול להשבית אותו', 'info');
        } else if (existing) {
          void this._queuesStore.update(existing.id, { active: !existing.active });
          this.push(existing.active ? 'התור הושבת · הודעות חדשות לא ייכנסו אליו' : 'התור הופעל מחדש', 'queue');
        } else {
          void this._queuesStore.add(
            {
              id: temporaryId(),
              searchId: action['search'].id,
              name: action['search'].name,
              color: QUEUE_COLORS[queues.length % QUEUE_COLORS.length],
              mine: true,
              active: true,
              words: [],
            },
            'end',
          );
          this.push('התור הופעל · הודעות חדשות שמתאימות לחיפוש ייכנסו אליו', 'queue');
        }
        break;
      }
      default:
        break;
    }
  };
}

/** clipboard text for "copy message details" */
export function copyMessageDetails(message: Message, chat: Chat, person: Person | undefined): void {
  const text = `צ׳אט: ${chat.title}\nאפליקציה: ${chat.app.name}\nשולח: ${person?.originalName || person?.name}\nזמן: ${TIME_ZONE(message.t)}\nתוכן: ${message.text || (message.attach ? message.attach.name : '')}\nמזהה: ${message.id}`;
  navigator.clipboard?.writeText(text);
}
