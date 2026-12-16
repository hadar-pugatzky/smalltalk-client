import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import {
  corpus,
  TIME_ZONE,
  appHas,
  assignOwner,
  chatInRange,
  isChatMember,
  ownerOf,
  readLocalStorage,
  timeZoneLabel,
  timeZoneState,
  writeLocalStorage,
} from '../data/corpus.db';
import { emptyFilters, emptyModes } from '../domain/facets.util';
import { defaultQuery, readQueryHash, runQuery, textQuery, writeQueryHash } from '../domain/query.engine';
import { QueueModel } from '../domain/queues.model';
import { SEED_SEARCHES } from '../domain/saved-searches.model';
import { ToastService } from '../services/toast.service';
import { Chat, Notification, TimeZoneSetting } from '../types/corpus.types';
import { QUEUE_COLORS, SEED_QUEUES, SEED_ALERTS } from '../consts/saved-searches.consts';
import { Action, AppState, PaneWidths } from '../types/app.types';
import { CLOSED_CHAT, FILTERS_VARIANT } from '../consts/app.consts';

/**
 * Global application store — the prototype's `App` state + `dispatch`,
 * kept as one reducer-style action vocabulary so every view (and the DOM-level
 * keyboard / tour engines) talks to the app the same way.
 */
@Injectable({ providedIn: 'root' })
export class AppStore {
  private _toast = inject(ToastService);

  public readonly $state = signal<AppState>(null as any);

  /* ----- layout state (not part of shareable app state) ----- */
  public readonly $userOpen = signal(true);
  public readonly $chatOpen = signal(true);
  public readonly $resultsOpen = signal(true);
  public readonly $filtersOpen = signal(false);
  public readonly $navigationMini = signal<boolean>(readLocalStorage('st.navigationMini', false));
  public readonly $paneWidths = signal<PaneWidths>({
    users: 290,
    chat: 340,
    results: 300,
    filters: 334,
    navigation: 234,
    ...readLocalStorage('st.paneWidths', {}),
  });
  public readonly $notifications = signal<Notification[]>([]);
  public readonly $reload = signal(0);
  /** filters actually applied to the results (the sidebar edits a draft until "apply") */
  public readonly $complexSearchApplied = signal<{ filters: any; modes: any } | null>(null);

  /* ----- derived ----- */
  public readonly $complexSearchOn = computed(() => !!(this.$state()?.complexSearchRun && FILTERS_VARIANT === 'sidebar'));
  /** state as seen by results/conversation: with the applied (not draft) filters */
  public readonly $appliedState = computed<AppState>(() => {
    const appState = this.$state(),
      applied = this.$complexSearchApplied();
    return applied ? { ...appState, complexSearchFilters: applied.filters, complexSearchModes: applied.modes } : appState;
  });
  /** visible chats: app + selected target (a target must be picked) */
  public readonly $visibleChats = computed<Chat[]>(() => {
    const appState = this.$state();
    if (!appState || !appState.subjectId) {
      return [];
    }
    return corpus.chats.filter(
      (chat) =>
        appHas(appState.appId, chat.appId) && isChatMember(chat, appState.subjectId) && chatInRange(chat, appState.range),
    );
  });
  public readonly $searchChats = computed<Chat[]>(() => {
    const appState = this.$state();
    if (!appState || appState.appId === 'none') {
      return [];
    }
    return corpus.chats.filter((chat) => appHas(appState.appId, chat.appId) && chatInRange(chat, appState.range));
  });
  public readonly $activeChat = computed<Chat | null>(() => {
    const appState = this.$state();
    return (appState && appState.activeChat && corpus.chatById[appState.activeChat]) || null;
  });

  /** call once the corpus is loaded */
  public init(): void {
    const savedDefaultApp = readLocalStorage('st.defaultApp', 'none');
    const savedTimeZone = readLocalStorage<TimeZoneSetting>('st.timeZone', { mode: 'zone', zone: 'il', offset: 3 });
    const savedSubjectId = readLocalStorage<string | null>('st.subject', null);
    const savedPinnedChatIds = readLocalStorage<string[]>('st.pinnedChatIds', []);
    const savedPinnedUserIds = readLocalStorage<string[]>('st.pinnedUserIds', []);
    const hashParams: Record<string, string> = {};
    (location.hash || '')
      .replace(/^#/, '')
      .split('&')
      .forEach((pair) => {
        const separator = pair.indexOf('=');
        if (separator > 0) {
          try {
            hashParams[pair.slice(0, separator)] = decodeURIComponent(pair.slice(separator + 1));
          } catch {
            /* bad uri */
          }
        }
      });
    const hashParamChat = hashParams['c'] && corpus.chatById[hashParams['c']] ? hashParams['c'] : null;
    const hashParamSubject = hashParams['u'] && corpus.subjectById[hashParams['u']] ? hashParams['u'] : null;
    timeZoneState.offset = savedTimeZone.offset;
    this.$notifications.set(corpus.notifications);
    this.$state.set({
      page: 'chats',
      appId:
        hashParams['app'] && (hashParams['app'] === 'all' || corpus.appById[hashParams['app']])
          ? hashParams['app']
          : savedDefaultApp,
      defaultApp: savedDefaultApp,
      complexSearchAutoOpen: readLocalStorage('st.complexSearchAutoOpen', false),
      usersAutoCollapse: readLocalStorage('st.usersAutoCollapse', true),
      smartSummaryDays: readLocalStorage('st.smartSummaryDays', 2),
      smartSummaryNavigation: null,
      timeZone: savedTimeZone,
      savedSearches: SEED_SEARCHES,
      alerts: SEED_ALERTS,
      queues: SEED_QUEUES,
      queueSeen: QueueModel.seed(SEED_QUEUES),
      queuePanel: null,
      queueFocus: null,
      newAlertFor: null,
      loadSearch: null,
      complexQuery: null,
      complexSearchOpen: false,
      complexSearchRun: null,
      complexSearchKey: 0,
      complexSearchEditId: null,
      complexSearchFilters: emptyFilters(),
      complexSearchModes: emptyModes(),
      complexSearchSort: 'hits',
      range: corpus.dateRange,
      globalSearch: '',
      listSearch: hashParams['ls'] || '',
      usersSearch: hashParams['us'] || '',
      activeChat: hashParamChat,
      subjectId: hashParamSubject || (savedSubjectId && corpus.subjectById[savedSubjectId] ? savedSubjectId : null),
      detailsOpen: false,
      detailsWide: false,
      chatSearchOpen: !!(hashParamChat && hashParams['cs']),
      chatSearch: hashParamChat ? hashParams['cs'] || '' : '',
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
    this.$complexSearchApplied.set({ filters: this.$state().complexSearchFilters, modes: this.$state().complexSearchModes });

    /* shareable link: a query in the URL runs immediately on load */
    const query = readQueryHash();
    if (query) {
      const ranQuery = runQuery(query),
        ui = query.viewState || {};
      this.$state.update((appState) => ({
        ...appState,
        page: 'chats',
        complexQuery: query,
        complexSearchRun: ranQuery,
        complexSearchOpen: true,
        complexSearchKey: appState.complexSearchKey + 1,
        complexSearchFilters: { ...emptyFilters(), ...(ui.filters || {}) },
        complexSearchModes: { ...emptyModes(), ...(ui.modes || {}) },
        complexSearchSort: ui.sort || 'hits',
      }));
      this.$complexSearchApplied.set({ filters: this.$state().complexSearchFilters, modes: this.$state().complexSearchModes });
      this.$resultsOpen.set(true);
      this.$filtersOpen.set(false);
      this.push('החיפוש מהקישור הורץ · ' + ranQuery.results.length + ' הודעות תואמות', 'link');
    }
  }

  /** last values the constructor's effects reacted to */
  private _last: { ranQuery: any; subjectId: any; appId: any } = { ranQuery: undefined, subjectId: undefined, appId: undefined };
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
        untracked(() => this.$complexSearchApplied.set({ filters: appState.complexSearchFilters, modes: appState.complexSearchModes }));
      }
    });
    effect(() => {
      const appState = this.$state();
      if (!appState) {
        return;
      }
      if (appState.complexSearchRun !== this._last.ranQuery) {
        this._last.ranQuery = appState.complexSearchRun;
        untracked(() => {
          this.$complexSearchApplied.set({ filters: appState.complexSearchFilters, modes: appState.complexSearchModes });
          if (appState.complexSearchRun) {
            this.$resultsOpen.set(true);
            this.$filtersOpen.set(false);
          }
        });
      }
    });
    /* picking a user makes them "me" in their chats and re-opens the chats column */
    effect(() => {
      const appState = this.$state();
      if (!appState) {
        return;
      }
      if (appState.subjectId !== this._last.subjectId) {
        this._last.subjectId = appState.subjectId;
        assignOwner(appState.subjectId ?? null);
        if (appState.subjectId) {
          untracked(() => this.$chatOpen.set(true));
        }
      }
    });
    /* every search lives in the URL: complex/global (q=) + app, user, users-tab, chats-list, in-chat */
    effect(() => {
      const appState = this.$state();
      if (!appState) {
        return;
      }
      try {
        const match = /[#&]q=([^&]+)/.exec(location.hash || '');
        const parts: string[] = [];
        if (match) {
          parts.push('q=' + match[1]);
        }
        const add = (key: string, value: any) => {
          if (value) {
            parts.push(key + '=' + encodeURIComponent(value));
          }
        };
        add('app', appState.appId !== 'none' ? appState.appId : '');
        add('u', appState.subjectId);
        add('us', appState.usersSearch);
        add('ls', appState.listSearch);
        add('c', appState.activeChat);
        add('m', appState.activeChat ? appState.deepLinkMessageId : '');
        add('cs', appState.chatSearchOpen ? appState.chatSearch : '');
        const hash = parts.length ? '#' + parts.join('&') : '';
        if (hash !== (location.hash || '')) {
          history.replaceState(null, '', location.pathname + location.search + hash);
        }
      } catch {
        /* ignore */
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
  public setNavigationMini(isMini: boolean): void {
    writeLocalStorage('st.navigationMini', isMini);
    this.$navigationMini.set(isMini);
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
    this.setNavigationMini(true);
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
        this.set(patch as any);
        break;
      }
      case 'SET_APP':
        if (action['appId'] === snapshot.appId) {
          break;
        }
        writeLocalStorage('st.subject', null);
        writeQueryHash(null);
        this.$state.update((appState) => ({
          ...appState,
          complexSearchRun: null,
          complexQuery: defaultQuery(action['appId']),
          complexSearchKey: appState.complexSearchKey + 1,
          complexSearchEditId: null,
          globalSearch: '',
          smartSummaryNavigation: null,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
        }));
        this.set({ ...CLOSED_CHAT, appId: action['appId'], subjectId: null, listSearch: '' });
        break;
      case 'SET_RANGE':
        this.$state.update((appState) => {
          const isInRange = (chat: Chat) => chatInRange(chat, action['range']) && appHas(appState.appId, chat.appId);
          const isSubjectOk =
            appState.subjectId && corpus.chats.some((chat) => isChatMember(chat, appState.subjectId) && isInRange(chat));
          if (!isSubjectOk && appState.subjectId) {
            writeLocalStorage('st.subject', null);
          }
          return { ...appState, ...CLOSED_CHAT, range: action['range'], ...(isSubjectOk ? {} : { subjectId: null }) };
        });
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
          chatSearch: '',
          chatSearchOpen: false,
          markedMessageId: null,
          translationOn: false,
          detailsWide: false,
          pendingScroll: null,
          smartSummaryNavigation: snapshot.smartSummaryNavigation && snapshot.smartSummaryNavigation.chatId === action['chatId'] ? snapshot.smartSummaryNavigation : null,
        });
        break;
      case 'OPEN_MESSAGE':
        if (action['fromGlobal']) {
          writeQueryHash(null);
          this.set({
            page: 'chats',
            complexSearchRun: null,
            complexSearchEditId: null,
            smartSummaryNavigation: null,
            complexSearchFilters: emptyFilters(),
            complexSearchModes: emptyModes(),
            complexSearchSort: 'hits',
            listSearch: '',
            detailsWide: false,
          });
        }
        this.set({
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          globalSearch: '',
          chatSearch: action['query'] || '',
          chatSearchOpen: !!action['query'],
          markedMessageId: action['msgId'],
        });
        break;
      case 'OPEN_NOTIFICATION':
        this.$notifications.update((notifications) =>
          notifications.map((notification) =>
            notification.id === action['notification'].id ? { ...notification, unread: false } : notification,
          ),
        );
        this.set({
          activeChat: action['notification'].chatId,
          subjectId: ownerOf(action['notification'].chatId),
          pendingScroll: action['notification'].targetMessageId,
          markedMessageId: action['notification'].targetMessageId,
          chatSearchOpen: false,
          chatSearch: '',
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
          chatSearch: '',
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
            (summaryNavigation.index + action['step'] + summaryNavigation.items.length) % summaryNavigation.items.length;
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
        this.push('ברירת המחדל עודכנה · ' + corpus.appById[action['appId']].name + ' ייטען בכל כניסה', 'check');
        break;
      case 'SAVE_SEARCH': {
        const newSearch = {
          id: 's' + Date.now(),
          pinned: false,
          created: 'היום',
          lastRun: 'עכשיו',
          hits: 0,
          contacts: [],
          rooms: [],
          ...action['search'],
        };
        this.$state.update((appState) => ({
          ...appState,
          savedSearches: [newSearch, ...appState.savedSearches],
          complexSearchEditId: action['keepEdit'] === false ? appState.complexSearchEditId : newSearch.id,
        }));
        this.push('החיפוש “' + newSearch.name + '” נשמר בפרופיל', 'star');
        break;
      }
      case 'UPDATE_SEARCH':
        this.$state.update((appState) => ({
          ...appState,
          savedSearches: appState.savedSearches.map((savedSearch) =>
            savedSearch.id === action['id'] ? { ...savedSearch, ...action['patch'] } : savedSearch,
          ),
        }));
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
          complexSearchEditId: appState.savedSearches.some((savedSearch) => savedSearch.id === action['search'].id)
            ? action['search'].id
            : null,
        }));
        this.push('“' + action['search'].name + '” נפתח לעריכה בחלון החיפוש המורכב', 'filter');
        break;
      }
      case 'RENAME_SEARCH':
        this.$state.update((appState) => ({
          ...appState,
          savedSearches: appState.savedSearches.map((savedSearch) =>
            savedSearch.id === action['id'] ? { ...savedSearch, name: action['name'] } : savedSearch,
          ),
        }));
        break;
      case 'PIN_SEARCH':
        this.$state.update((appState) => ({
          ...appState,
          savedSearches: appState.savedSearches.map((savedSearch) =>
            savedSearch.id === action['id'] ? { ...savedSearch, pinned: !savedSearch.pinned } : savedSearch,
          ),
        }));
        break;
      case 'DUPLICATE_SEARCH': {
        const isExisting = !!action['search'];
        const source =
          action['search'] || snapshot.savedSearches.find((savedSearch) => savedSearch.id === action['id']);
        if (!source) {
          break;
        }
        const { owner, shared, subs, ...base } = source;
        this.$state.update((appState) => ({
          ...appState,
          savedSearches: [
            {
              ...base,
              id: 's' + Date.now(),
              name: isExisting ? source.name : source.name + ' — עותק',
              pinned: false,
              created: 'היום',
              lastRun: '—',
            },
            ...appState.savedSearches,
          ],
        }));
        this.push(isExisting ? '“' + source.name + '” שוכפל לחיפושים שלי' : 'החיפוש שוכפל', 'copy');
        break;
      }
      case 'DELETE_SEARCH':
        this.$state.update((appState) => ({
          ...appState,
          savedSearches: appState.savedSearches.filter((savedSearch) => savedSearch.id !== action['id']),
          alerts: appState.alerts.filter((alert) => alert.searchId !== action['id']),
        }));
        this.push('החיפוש השמור נמחק');
        break;
      case 'TOGGLE_PIN_CHAT': {
        const chat = corpus.chatById[action['chatId']],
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
        const subject = corpus.subjectById[action['id']],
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
        const subject = corpus.subjectById[action['id']];
        if (!subject) {
          break;
        }
        if (action['toggle'] && snapshot.subjectId === action['id']) {
          writeLocalStorage('st.subject', null);
          this.set({ ...CLOSED_CHAT, subjectId: null, listSearch: '' });
          this.push('הבחירה במשתמש ' + subject.name + ' בוטלה', 'user');
          break;
        }
        writeLocalStorage('st.subject', action['id']);
        if (snapshot.usersAutoCollapse) {
          this.$userOpen.set(false);
        }
        this.set({ ...CLOSED_CHAT, subjectId: action['id'], listSearch: '' });
        const count = subject.chatIds.filter((id) => {
          const chat = corpus.chatById[id];
          return chat && appHas(snapshot.appId, chat.appId) && chatInRange(chat, snapshot.range);
        }).length;
        this.push('נבחר המשתמש ' + subject.name + ' · ' + count + ' צ׳אטים נטענו', 'user');
        break;
      }
      case 'RESET_ALL':
        writeLocalStorage('st.subject', null);
        writeQueryHash(null);
        this.set({
          ...CLOSED_CHAT,
          page: 'chats',
          appId: 'none',
          subjectId: null,
          smartSummaryNavigation: null,
          complexQuery: null,
          complexSearchOpen: false,
          complexSearchRun: null,
          complexSearchKey: snapshot.complexSearchKey + 1,
          complexSearchEditId: null,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
          globalSearch: '',
          listSearch: '',
          usersSearch: '',
          deepLinkMessageId: null,
        });
        this.$complexSearchApplied.set({ filters: this.$state().complexSearchFilters, modes: this.$state().complexSearchModes });
        // a full reset starts over: the users and chats columns open again, as on startup
        this.$userOpen.set(true);
        this.$chatOpen.set(true);
        break;
      case 'CLEAR_SUBJECT':
        writeLocalStorage('st.subject', null);
        this.set({
          subjectId: null,
          activeChat: null,
          listSearch: '',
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
          complexQuery: appState.complexQuery || defaultQuery(appState.appId),
          complexSearchKey: appState.complexSearchKey + 1,
        }));
        break;
      case 'CLOSE_COMPLEX_SEARCH':
        this.set({ complexSearchOpen: false });
        break;
      case 'RUN_COMPLEX_SEARCH': {
        const query = action['complexQuery'] || snapshot.complexQuery || defaultQuery(snapshot.appId);
        const ranQuery = runQuery(query);
        writeQueryHash(query, { filters: null, modes: null, sort: 'hits' });
        const isSwitched = query.appId && query.appId !== snapshot.appId;
        this.set({
          complexQuery: query,
          complexSearchRun: ranQuery,
          page: 'chats',
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
          ...(isSwitched ? { appId: query.appId } : {}),
        });
        this.push(
          ranQuery.results.length +
            ' הודעות תואמות · התוצאות מוצגות ברשימת הצ׳אטים' +
            (isSwitched
              ? ' · עברנו ל' + (corpus.appById[query.appId] ? corpus.appById[query.appId].name : query.appId)
              : ''),
          'filter',
        );
        break;
      }
      case 'TOGGLE_COMPLEX_SEARCH_FILTER':
        this.$state.update((appState) => {
          const current: string[] = (appState.complexSearchFilters || emptyFilters())[action['category']] || [];
          const next = current.includes(action['value'])
            ? current.filter((value) => value !== action['value'])
            : [...current, action['value']];
          const filters = { ...(appState.complexSearchFilters || emptyFilters()), [action['category']]: next };
          if (appState.complexQuery) {
            writeQueryHash(appState.complexQuery, { filters, modes: appState.complexSearchModes, sort: appState.complexSearchSort });
          }
          return { ...appState, complexSearchFilters: filters };
        });
        break;
      case 'SET_COMPLEX_SEARCH_PERIOD':
        this.$state.update((appState) => {
          const filters = { ...emptyFilters(), ...(appState.complexSearchFilters || {}), period: action['period'] };
          if (appState.complexQuery) {
            writeQueryHash(appState.complexQuery, { filters, modes: appState.complexSearchModes, sort: appState.complexSearchSort });
          }
          return { ...appState, complexSearchFilters: filters };
        });
        break;
      case 'SET_COMPLEX_SEARCH_MODE':
        this.$state.update((appState) => {
          const modes = { ...(appState.complexSearchModes || emptyModes()), [action['category']]: action['mode'] };
          if (appState.complexQuery) {
            writeQueryHash(appState.complexQuery, { filters: appState.complexSearchFilters, modes, sort: appState.complexSearchSort });
          }
          return { ...appState, complexSearchModes: modes };
        });
        break;
      case 'SET_COMPLEX_SEARCH_SORT':
        this.$state.update((appState) => {
          if (appState.complexQuery) {
            writeQueryHash(appState.complexQuery, { filters: appState.complexSearchFilters, modes: appState.complexSearchModes, sort: action['sort'] });
          }
          return { ...appState, complexSearchSort: action['sort'] };
        });
        break;
      case 'CLEAR_COMPLEX_SEARCH_FILTERS':
        this.$state.update((appState) => {
          if (appState.complexQuery) {
            writeQueryHash(appState.complexQuery, { filters: null, modes: null, sort: appState.complexSearchSort });
          }
          return { ...appState, complexSearchFilters: emptyFilters(), complexSearchModes: emptyModes() };
        });
        break;
      case 'RUN_TEXT': {
        const text = (action['text'] || '').trim();
        if (!text) {
          break;
        }
        const query = textQuery(text, snapshot.appId),
          ranQuery = runQuery(query);
        writeQueryHash(query, { filters: null, modes: null, sort: 'hits' });
        this.set({
          complexQuery: query,
          complexSearchRun: ranQuery,
          page: 'chats',
          globalSearch: text,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
        });
        this.push(ranQuery.results.length + ' הודעות תואמות “' + text + '” · התוצאות ברשימת הצ׳אטים', 'search');
        break;
      }
      case 'OPEN_COMPLEX_SEARCH_MESSAGE': {
        const text = (action['text'] || '').trim();
        if (!text) {
          break;
        }
        const query = textQuery(text, snapshot.appId),
          ranQuery = runQuery(query);
        writeQueryHash(query, { filters: null, modes: null, sort: 'hits' });
        this.set({
          complexQuery: query,
          complexSearchRun: ranQuery,
          page: 'chats',
          globalSearch: text,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: action['msgId'],
          chatSearchOpen: false,
          chatSearch: '',
          detailsWide: false,
        });
        this.push(ranQuery.results.length + ' הודעות תואמות “' + text + '” · נווט בין ההתאמות בצ׳אט', 'filter');
        break;
      }
      case 'DETACH_SEARCH':
        this.set({ complexSearchEditId: null });
        this.push('העריכה נותקה — התנאים נשארו כחיפוש לא שמור', 'filter');
        break;
      case 'NEW_COMPLEX_SEARCH':
        writeQueryHash(null);
        this.$state.update((appState) => ({
          ...appState,
          page: 'chats',
          complexSearchOpen: true,
          complexSearchEditId: null,
          complexSearchRun: null,
          complexQuery: defaultQuery(appState.appId),
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
        }));
        this.push('חיפוש חדש — הכל נוקה', 'reset');
        break;
      case 'CLEAR_COMPLEX_SEARCH':
        writeQueryHash(null);
        this.set({ complexSearchRun: null, complexSearchFilters: emptyFilters(), complexSearchModes: emptyModes() });
        break;
      case 'OPEN_COMPLEX_SEARCH_CHAT':
        this.set({
          page: 'chats',
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: null,
          chatSearchOpen: false,
          chatSearch: '',
          detailsWide: false,
          globalSearch: '',
        });
        break;
      case 'LOAD_SEARCH': {
        const query = {
          appId: snapshot.appId,
          contacts: action['search'].contacts || [],
          rooms: action['search'].rooms || [],
          tree: action['search'].tree,
          name: action['search'].name,
        };
        const ranQuery = runQuery(query);
        writeQueryHash(query, { filters: null, modes: null, sort: 'hits' });
        this.$state.update((appState) => ({
          ...appState,
          page: 'chats',
          complexQuery: query,
          complexSearchRun: ranQuery,
          complexSearchOpen: appState.complexSearchAutoOpen ? true : appState.complexSearchOpen,
          complexSearchKey: appState.complexSearchKey + 1,
          complexSearchEditId: appState.savedSearches.some((savedSearch) => savedSearch.id === action['search'].id)
            ? action['search'].id
            : null,
          complexSearchFilters: emptyFilters(),
          complexSearchModes: emptyModes(),
          complexSearchSort: 'hits',
        }));
        this.push('נטען החיפוש “' + action['search'].name + '” · ' + ranQuery.results.length + ' הודעות', 'filter');
        break;
      }
      case 'ADD_ALERT':
        this.$state.update((appState) => ({
          ...appState,
          alerts: [{ ...action['alert'], id: 'a' + Date.now() }, ...appState.alerts],
        }));
        this.push('ההתראה נוצרה', 'bell');
        break;
      case 'UPDATE_ALERT':
        this.$state.update((appState) => ({
          ...appState,
          alerts: appState.alerts.map((alert) => (alert.id === action['alert'].id ? action['alert'] : alert)),
        }));
        this.push('ההתראה עודכנה', 'bell');
        break;
      case 'TOGGLE_ALERT':
        this.$state.update((appState) => ({
          ...appState,
          alerts: appState.alerts.map((alert) =>
            alert.id === action['id'] ? { ...alert, active: !alert.active } : alert,
          ),
        }));
        break;
      case 'DELETE_ALERT':
        this.$state.update((appState) => ({
          ...appState,
          alerts: appState.alerts.filter((alert) => alert.id !== action['id']),
        }));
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
          chatSearch: snapshot.chatSearchOpen ? '' : snapshot.chatSearch,
        });
        break;
      case 'OPEN_VIEWER':
        this.set({ viewer: { chatId: action['chatId'], fileId: action['fileId'], attachment: action['attachment'] || null } });
        break;
      case 'CLOSE_VIEWER':
        this.set({ viewer: null });
        break;
      case 'SCROLL_TO_MESSAGE':
        this.set({
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: action['msgId'],
        });
        break;
      case 'OPEN_FROM_SEARCH':
        this.set({
          page: 'chats',
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: action['msgId'],
          chatSearchOpen: false,
          chatSearch: '',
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
        const at = QueueModel.now();
        this.$state.update((appState) => {
          const seen = { ...appState.queueSeen };
          action['ids'].forEach((id: string) => {
            seen[id] = { by: 'me', at };
          });
          return { ...appState, queueSeen: seen };
        });
        this.push(
          action['ids'].length > 1
            ? action['ids'].length + ' פריטים סומנו כנראו · יצאו מהתור לכל הצוות'
            : 'סומן כנראה · יצא מהתור לכל הצוות',
          'check',
        );
        break;
      }
      case 'MARK_QUEUE_UNSEEN':
        this.$state.update((appState) => {
          const seen = { ...appState.queueSeen };
          delete seen[action['id']];
          return { ...appState, queueSeen: seen };
        });
        this.push('הפריט הוחזר לתור', 'queue');
        break;
      case 'OPEN_QUEUE':
        this.set({ page: 'queues', queueFocus: action['queueId'] ? { queueId: action['queueId'], time: Date.now() } : null });
        break;
      case 'OPEN_QUEUE_MESSAGE':
        this.set({
          page: 'chats',
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMessageId: action['msgId'],
          chatSearchOpen: false,
          chatSearch: '',
        });
        this.push('נפתח מתוך תור · ההודעה מסומנת', 'queue');
        break;
      case 'TOGGLE_QUEUE': {
        const existing = snapshot.queues.find((queue) => queue.searchId === action['search'].id);
        if (existing) {
          this.$state.update((appState) => ({
            ...appState,
            queues: appState.queues.map((queue) =>
              queue.id === existing.id ? { ...queue, active: !queue.active } : queue,
            ),
          }));
          this.push(existing.active ? 'התור הושבת · הודעות חדשות לא ייכנסו אליו' : 'התור הופעל מחדש', 'queue');
        } else {
          this.$state.update((appState) => ({
            ...appState,
            queues: [
              ...appState.queues,
              {
                id: 'q' + Date.now(),
                searchId: action['search'].id,
                name: action['search'].name,
                color: QUEUE_COLORS[appState.queues.length % QUEUE_COLORS.length],
                mine: !action['search'].shared,
                owner: action['search'].owner,
                active: true,
                words: [],
              },
            ],
          }));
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
export function copyMessageDetails(message: any, chat: Chat): void {
  const person: any = corpus.people[message.sender];
  const text = `צ׳אט: ${chat.title}\nאפליקציה: ${chat.app.name}\nשולח: ${person?.originalName || person?.name}\nזמן: ${TIME_ZONE(message.t)}\nתוכן: ${message.text || (message.attach ? message.attach.name : '')}\nמזהה: ${message.id}`;
  navigator.clipboard?.writeText(text);
}
