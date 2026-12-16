import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import {
  corpus,
  TIME_ZONE,
  appHas,
  chatInRange,
  ownerOf,
  readLocalStorage,
  timeZoneLabel,
  timeZoneState,
  writeLocalStorage,
} from '../data/corpus.db';
import { emptyFilters, emptyModes } from '../domain/facets.util';
import { defaultQuery, readQueryHash, runQuery, textQuery, writeQueryHash } from '../domain/query.engine';
import { STQ } from '../domain/queues.model';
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
  public readonly $navigationMini = signal<boolean>(readLocalStorage('st.navMini', false));
  public readonly $paneWidths = signal<PaneWidths>({
    usr: 290,
    chat: 340,
    res: 300,
    fil: 334,
    nav: 234,
    ...readLocalStorage('st.paneW', {}),
  });
  public readonly $notifications = signal<Notification[]>([]);
  public readonly $reload = signal(0);
  /** filters actually applied to the results (the sidebar edits a draft until "apply") */
  public readonly $complexSearchApplied = signal<{ f: any; m: any } | null>(null);

  /* ----- derived ----- */
  public readonly $complexSearchOn = computed(() => !!(this.$state()?.cxRan && FILTERS_VARIANT === 'sidebar'));
  /** state as seen by results/conversation: with the applied (not draft) filters */
  public readonly $appliedState = computed<AppState>(() => {
    const appState = this.$state(),
      applied = this.$complexSearchApplied();
    return applied ? { ...appState, cxFilters: applied.f, cxModes: applied.m } : appState;
  });
  /** visible chats: app + selected target (a target must be picked) */
  public readonly $visibleChats = computed<Chat[]>(() => {
    const appState = this.$state();
    if (!appState || !appState.subjectId) {
      return [];
    }
    return corpus.chats.filter(
      (chat) =>
        appHas(appState.appId, chat.appId) && chat.owner === appState.subjectId && chatInRange(chat, appState.range),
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
    const savedTimeZone = readLocalStorage<TimeZoneSetting>('st.tz', { mode: 'zone', zone: 'il', offset: 3 });
    const savedSubjectId = readLocalStorage<string | null>('st.subject', null);
    const savedPinChats = readLocalStorage<string[]>('st.pinChats', []);
    const savedPinUsers = readLocalStorage<string[]>('st.pinUsers', []);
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
      cxAutoOpen: readLocalStorage('st.cxAutoOpen', false),
      usrAutoCollapse: readLocalStorage('st.usrAutoCollapse', true),
      smartSum: readLocalStorage('st.smartSum', 2),
      ssNav: null,
      tz: savedTimeZone,
      savedSearches: SEED_SEARCHES,
      alerts: SEED_ALERTS,
      queues: SEED_QUEUES,
      qSeen: STQ.seed(SEED_QUEUES),
      qPanel: null,
      qFocus: null,
      newAlertFor: null,
      loadSearch: null,
      cx: null,
      cxOpen: false,
      cxRan: null,
      cxKey: 0,
      cxEditId: null,
      cxFilters: emptyFilters(),
      cxModes: emptyModes(),
      cxSort: 'hits',
      range: corpus.dateRange,
      gsearch: '',
      listSearch: hashParams['ls'] || '',
      usrSearch: hashParams['us'] || '',
      activeChat: hashParamChat,
      subjectId: hashParamSubject || (savedSubjectId && corpus.subjectById[savedSubjectId] ? savedSubjectId : null),
      detailsOpen: false,
      detailsWide: false,
      chatSearchOpen: !!(hashParamChat && hashParams['cs']),
      chatSearch: hashParamChat ? hashParams['cs'] || '' : '',
      transOn: false,
      transId: null,
      markedMsg: null,
      viewer: null,
      pendingScroll: hashParamChat && hashParams['m'] ? hashParams['m'] : null,
      deepLinkMsg: hashParamChat && hashParams['m'] ? hashParams['m'] : null,
      wallpaper: true,
      pinChats: Array.isArray(savedPinChats) ? savedPinChats : [],
      pinUsers: Array.isArray(savedPinUsers) ? savedPinUsers : [],
    });
    this.$complexSearchApplied.set({ f: this.$state().cxFilters, m: this.$state().cxModes });

    /* shareable link: a query in the URL runs immediately on load */
    const query = readQueryHash();
    if (query) {
      const ranQuery = runQuery(query),
        ui = query._ui || {};
      this.$state.update((appState) => ({
        ...appState,
        page: 'chats',
        cx: query,
        cxRan: ranQuery,
        cxOpen: true,
        cxKey: appState.cxKey + 1,
        cxFilters: { ...emptyFilters(), ...(ui.filters || {}) },
        cxModes: { ...emptyModes(), ...(ui.modes || {}) },
        cxSort: ui.sort || 'hits',
      }));
      this.$complexSearchApplied.set({ f: this.$state().cxFilters, m: this.$state().cxModes });
      this.$resultsOpen.set(true);
      this.$filtersOpen.set(false);
      this.push('החיפוש מהקישור הורץ · ' + ranQuery.results.length + ' הודעות תואמות', 'link');
    }
  }

  /** last values the constructor's effects reacted to */
  private _last: { ran: any; subj: any; app: any } = { ran: undefined, subj: undefined, app: undefined };
  constructor() {
    /* applied filters follow the draft while the filter pane is closed, and reset on every new run */
    effect(() => {
      const appState = this.$state();
      if (!appState) {
        return;
      }
      const isFiltersOpen = this.$filtersOpen();
      appState.cxFilters;
      appState.cxModes;
      if (!isFiltersOpen) {
        untracked(() => this.$complexSearchApplied.set({ f: appState.cxFilters, m: appState.cxModes }));
      }
    });
    effect(() => {
      const appState = this.$state();
      if (!appState) {
        return;
      }
      if (appState.cxRan !== this._last.ran) {
        this._last.ran = appState.cxRan;
        untracked(() => {
          this.$complexSearchApplied.set({ f: appState.cxFilters, m: appState.cxModes });
          if (appState.cxRan) {
            this.$resultsOpen.set(true);
            this.$filtersOpen.set(false);
          }
        });
      }
    });
    /* picking a user re-opens the chats column */
    effect(() => {
      const appState = this.$state();
      if (!appState) {
        return;
      }
      if (appState.subjectId !== this._last.subj) {
        this._last.subj = appState.subjectId;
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
        add('us', appState.usrSearch);
        add('ls', appState.listSearch);
        add('c', appState.activeChat);
        add('m', appState.activeChat ? appState.deepLinkMsg : '');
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
      if (!appState || appState.appId === this._last.app) {
        return;
      }
      this._last.app = appState.appId;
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
        timeZoneState.offset = appState.tz.offset;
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
      writeLocalStorage('st.paneW', next);
      return next;
    });
  }
  public setNavigationMini(isMini: boolean): void {
    writeLocalStorage('st.navMini', isMini);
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
      this.set({ cxFilters: applied.f, cxModes: applied.m });
    }
  }
  public applyDraft(): void {
    const appState = this.$state();
    this.$complexSearchApplied.set({ f: appState.cxFilters, m: appState.cxModes });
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
          cxRan: null,
          cx: defaultQuery(action['appId']),
          cxKey: appState.cxKey + 1,
          cxEditId: null,
          gsearch: '',
          ssNav: null,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
        }));
        this.set({ ...CLOSED_CHAT, appId: action['appId'], subjectId: null, listSearch: '' });
        break;
      case 'SET_RANGE':
        this.$state.update((appState) => {
          const isInRange = (chat: Chat) => chatInRange(chat, action['range']) && appHas(appState.appId, chat.appId);
          const isSubjectOk =
            appState.subjectId && corpus.chats.some((chat) => chat.owner === appState.subjectId && isInRange(chat));
          if (!isSubjectOk && appState.subjectId) {
            writeLocalStorage('st.subject', null);
          }
          return { ...appState, ...CLOSED_CHAT, range: action['range'], ...(isSubjectOk ? {} : { subjectId: null }) };
        });
        this.push('התאריכים עודכנו · נטענים רק משתמשים וצ׳אטים עם הודעות בטווח', 'calendar');
        break;
      case 'OPEN_CHAT':
        if (action['toggle'] && snapshot.activeChat === action['chatId']) {
          this.set({ ...CLOSED_CHAT, ssNav: null });
          break;
        }
        if (snapshot.usrAutoCollapse && !this.$complexSearchOn()) {
          this.$chatOpen.set(false);
        }
        this.set({
          activeChat: action['chatId'],
          chatSearch: '',
          chatSearchOpen: false,
          markedMsg: null,
          transOn: false,
          detailsWide: false,
          pendingScroll: null,
          ssNav: snapshot.ssNav && snapshot.ssNav.chatId === action['chatId'] ? snapshot.ssNav : null,
        });
        break;
      case 'OPEN_MESSAGE':
        if (action['fromGlobal']) {
          writeQueryHash(null);
          this.set({
            page: 'chats',
            cxRan: null,
            cxEditId: null,
            ssNav: null,
            cxFilters: emptyFilters(),
            cxModes: emptyModes(),
            cxSort: 'hits',
            listSearch: '',
            detailsWide: false,
          });
        }
        this.set({
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          gsearch: '',
          chatSearch: action['query'] || '',
          chatSearchOpen: !!action['query'],
          markedMsg: action['msgId'],
        });
        break;
      case 'OPEN_NOTIF':
        this.$notifications.update((notifications) =>
          notifications.map((notification) =>
            notification.id === action['notif'].id ? { ...notification, unread: false } : notification,
          ),
        );
        this.set({
          activeChat: action['notif'].chatId,
          subjectId: ownerOf(action['notif'].chatId),
          pendingScroll: action['notif'].targetMsg,
          markedMsg: action['notif'].targetMsg,
          chatSearchOpen: false,
          chatSearch: '',
        });
        this.push('נפתח מתוך התראה · ההודעה מסומנת', 'bell');
        break;
      case 'READ_ALL_NOTIFS':
        this.$notifications.update((notifications) =>
          notifications.map((notification) => ({ ...notification, unread: false })),
        );
        break;
      case 'SET_TZ':
        timeZoneState.offset = action['tz'].offset;
        writeLocalStorage('st.tz', action['tz']);
        this.set({ tz: action['tz'] });
        this.push('אזור הזמן שונה ל' + timeZoneLabel(action['tz']) + ' · כל השעות מוצגות מחדש', 'clock');
        break;
      case 'SS_GO': {
        const item = action['nav'].items[Math.max(0, action['i'])];
        this.$state.update((appState) => ({
          ...appState,
          page: 'chats',
          activeChat: action['nav'].chatId,
          ssNav: { ...action['nav'], i: Math.max(0, action['i']), tick: Date.now() },
          pendingScroll: appState.activeChat === action['nav'].chatId ? appState.pendingScroll : item.id,
          chatSearchOpen: false,
          chatSearch: '',
          detailsWide: false,
          transOn: appState.activeChat === action['nav'].chatId ? appState.transOn : false,
        }));
        break;
      }
      case 'SS_STEP':
        this.$state.update((appState) => {
          const summaryNavigation = appState.ssNav;
          if (!summaryNavigation) {
            return appState;
          }
          const nextIndex =
            (summaryNavigation.i + action['d'] + summaryNavigation.items.length) % summaryNavigation.items.length;
          return { ...appState, ssNav: { ...summaryNavigation, i: nextIndex, tick: Date.now() } };
        });
        break;
      case 'SS_CLOSE':
        this.set({ ssNav: null });
        break;
      case 'SET_SMART_SUM':
        writeLocalStorage('st.smartSum', action['days']);
        this.set({ smartSum: action['days'] });
        break;
      case 'SET_USR_COLLAPSE':
        writeLocalStorage('st.usrAutoCollapse', action['on']);
        this.set({ usrAutoCollapse: action['on'] });
        break;
      case 'SET_CX_AUTO':
        writeLocalStorage('st.cxAutoOpen', action['on']);
        this.set({ cxAutoOpen: action['on'] });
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
          cxEditId: action['keepEdit'] === false ? appState.cxEditId : newSearch.id,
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
          cx: query,
          cxOpen: true,
          cxKey: appState.cxKey + 1,
          cxEditId: appState.savedSearches.some((savedSearch) => savedSearch.id === action['search'].id)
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
      case 'DUP_SEARCH': {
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
          isOn = snapshot.pinChats.includes(action['chatId']);
        const next = isOn
          ? snapshot.pinChats.filter((id) => id !== action['chatId'])
          : [action['chatId'], ...snapshot.pinChats];
        writeLocalStorage('st.pinChats', next);
        this.set({ pinChats: next });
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
          isOn = snapshot.pinUsers.includes(action['id']);
        const next = isOn
          ? snapshot.pinUsers.filter((id) => id !== action['id'])
          : [action['id'], ...snapshot.pinUsers];
        writeLocalStorage('st.pinUsers', next);
        this.set({ pinUsers: next });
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
        if (snapshot.usrAutoCollapse) {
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
          ssNav: null,
          cx: null,
          cxOpen: false,
          cxRan: null,
          cxKey: snapshot.cxKey + 1,
          cxEditId: null,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
          gsearch: '',
          listSearch: '',
          usrSearch: '',
          deepLinkMsg: null,
        });
        this.$complexSearchApplied.set({ f: this.$state().cxFilters, m: this.$state().cxModes });
        break;
      case 'CLEAR_SUBJECT':
        writeLocalStorage('st.subject', null);
        this.set({
          subjectId: null,
          activeChat: null,
          listSearch: '',
          detailsOpen: false,
          markedMsg: null,
          pendingScroll: null,
        });
        break;
      case 'OPEN_CX':
        this._reopenComplexSearchWindow();
        this.$state.update((appState) => ({
          ...appState,
          page: 'chats',
          cxOpen: true,
          cx: appState.cx || defaultQuery(appState.appId),
          cxKey: appState.cxKey + 1,
        }));
        break;
      case 'CLOSE_CX':
        this.set({ cxOpen: false });
        break;
      case 'RUN_CX': {
        const query = action['cx'] || snapshot.cx || defaultQuery(snapshot.appId);
        const ranQuery = runQuery(query);
        writeQueryHash(query, { filters: null, modes: null, sort: 'hits' });
        const isSwitched = query.appId && query.appId !== snapshot.appId;
        this.set({
          cx: query,
          cxRan: ranQuery,
          page: 'chats',
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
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
      case 'TOGGLE_CXF':
        this.$state.update((appState) => {
          const current: string[] = (appState.cxFilters || emptyFilters())[action['cat']] || [];
          const next = current.includes(action['value'])
            ? current.filter((value) => value !== action['value'])
            : [...current, action['value']];
          const filters = { ...(appState.cxFilters || emptyFilters()), [action['cat']]: next };
          if (appState.cx) {
            writeQueryHash(appState.cx, { filters, modes: appState.cxModes, sort: appState.cxSort });
          }
          return { ...appState, cxFilters: filters };
        });
        break;
      case 'SET_CXPERIOD':
        this.$state.update((appState) => {
          const filters = { ...emptyFilters(), ...(appState.cxFilters || {}), period: action['period'] };
          if (appState.cx) {
            writeQueryHash(appState.cx, { filters, modes: appState.cxModes, sort: appState.cxSort });
          }
          return { ...appState, cxFilters: filters };
        });
        break;
      case 'SET_CXMODE':
        this.$state.update((appState) => {
          const modes = { ...(appState.cxModes || emptyModes()), [action['cat']]: action['mode'] };
          if (appState.cx) {
            writeQueryHash(appState.cx, { filters: appState.cxFilters, modes, sort: appState.cxSort });
          }
          return { ...appState, cxModes: modes };
        });
        break;
      case 'SET_CXSORT':
        this.$state.update((appState) => {
          if (appState.cx) {
            writeQueryHash(appState.cx, { filters: appState.cxFilters, modes: appState.cxModes, sort: action['sort'] });
          }
          return { ...appState, cxSort: action['sort'] };
        });
        break;
      case 'CLEAR_CXF':
        this.$state.update((appState) => {
          if (appState.cx) {
            writeQueryHash(appState.cx, { filters: null, modes: null, sort: appState.cxSort });
          }
          return { ...appState, cxFilters: emptyFilters(), cxModes: emptyModes() };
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
          cx: query,
          cxRan: ranQuery,
          page: 'chats',
          gsearch: text,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
        });
        this.push(ranQuery.results.length + ' הודעות תואמות “' + text + '” · התוצאות ברשימת הצ׳אטים', 'search');
        break;
      }
      case 'OPEN_CX_MESSAGE': {
        const text = (action['text'] || '').trim();
        if (!text) {
          break;
        }
        const query = textQuery(text, snapshot.appId),
          ranQuery = runQuery(query);
        writeQueryHash(query, { filters: null, modes: null, sort: 'hits' });
        this.set({
          cx: query,
          cxRan: ranQuery,
          page: 'chats',
          gsearch: text,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMsg: action['msgId'],
          chatSearchOpen: false,
          chatSearch: '',
          detailsWide: false,
        });
        this.push(ranQuery.results.length + ' הודעות תואמות “' + text + '” · נווט בין ההתאמות בצ׳אט', 'filter');
        break;
      }
      case 'DETACH_SEARCH':
        this.set({ cxEditId: null });
        this.push('העריכה נותקה — התנאים נשארו כחיפוש לא שמור', 'filter');
        break;
      case 'NEW_CX':
        writeQueryHash(null);
        this.$state.update((appState) => ({
          ...appState,
          page: 'chats',
          cxOpen: true,
          cxEditId: null,
          cxRan: null,
          cx: defaultQuery(appState.appId),
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
        }));
        this.push('חיפוש חדש — הכל נוקה', 'reset');
        break;
      case 'CLEAR_CX':
        writeQueryHash(null);
        this.set({ cxRan: null, cxFilters: emptyFilters(), cxModes: emptyModes() });
        break;
      case 'OPEN_CX_CHAT':
        this.set({
          page: 'chats',
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMsg: null,
          chatSearchOpen: false,
          chatSearch: '',
          detailsWide: false,
          gsearch: '',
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
          cx: query,
          cxRan: ranQuery,
          cxOpen: appState.cxAutoOpen ? true : appState.cxOpen,
          cxKey: appState.cxKey + 1,
          cxEditId: appState.savedSearches.some((savedSearch) => savedSearch.id === action['search'].id)
            ? action['search'].id
            : null,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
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
      case 'NAV_CHAT': {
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
        this.set({ viewer: { chatId: action['chatId'], fileId: action['fileId'], att: action['att'] || null } });
        break;
      case 'CLOSE_VIEWER':
        this.set({ viewer: null });
        break;
      case 'SCROLL_TO_MSG':
        this.set({
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMsg: action['msgId'],
        });
        break;
      case 'OPEN_FROM_SEARCH':
        this.set({
          page: 'chats',
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMsg: action['msgId'],
          chatSearchOpen: false,
          chatSearch: '',
        });
        this.push('נפתח מתוך חיפוש מורכב · ההודעה מסומנת', 'filter');
        break;
      case 'REQUEST_FILE':
        this.push('נשלחה בקשה לקובץ “' + action['name'] + '” · בקשה חד-כיוונית', 'request');
        break;
      case 'MARK_MSG':
        this.set({ markedMsg: snapshot.markedMsg === action['msgId'] ? null : action['msgId'] });
        break;
      case 'TOAST':
        this.push(action['text'], action['icon'] || 'check');
        break;
      case 'Q_SEEN': {
        const at = STQ.now();
        this.$state.update((appState) => {
          const seen = { ...appState.qSeen };
          action['ids'].forEach((id: string) => {
            seen[id] = { by: 'me', at };
          });
          return { ...appState, qSeen: seen };
        });
        this.push(
          action['ids'].length > 1
            ? action['ids'].length + ' פריטים סומנו כנראו · יצאו מהתור לכל הצוות'
            : 'סומן כנראה · יצא מהתור לכל הצוות',
          'check',
        );
        break;
      }
      case 'Q_UNSEEN':
        this.$state.update((appState) => {
          const seen = { ...appState.qSeen };
          delete seen[action['id']];
          return { ...appState, qSeen: seen };
        });
        this.push('הפריט הוחזר לתור', 'queue');
        break;
      case 'OPEN_Q':
        this.set({ page: 'queues', qFocus: action['q'] ? { q: action['q'], t: Date.now() } : null });
        break;
      case 'OPEN_Q_MSG':
        this.set({
          page: 'chats',
          activeChat: action['chatId'],
          subjectId: ownerOf(action['chatId']),
          pendingScroll: action['msgId'],
          markedMsg: action['msgId'],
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
                col: QUEUE_COLORS[appState.queues.length % QUEUE_COLORS.length],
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
  const person: any = corpus.P[message.sender];
  const text = `צ׳אט: ${chat.title}\nאפליקציה: ${chat.app.name}\nשולח: ${person?.origName || person?.name}\nזמן: ${TIME_ZONE(message.t)}\nתוכן: ${message.text || (message.attach ? message.attach.name : '')}\nמזהה: ${message.id}`;
  navigator.clipboard?.writeText(text);
}
