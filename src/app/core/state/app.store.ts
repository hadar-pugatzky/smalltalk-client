import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { D, TZ, appHas, chatInRange, ownerOf, readLS, tzLabel, tzState, writeLS } from '../data/corpus.db';
import { emptyFilters, emptyModes } from '../domain/facets.util';
import { defaultQuery, readQueryHash, runQuery, textQuery, writeQueryHash } from '../domain/query.engine';
import { STQ } from '../domain/queues.model';
import { SEED_SEARCHES } from '../domain/saved-searches.model';
import { ToastService } from '../services/toast.service';
import { Chat, Notification, TzSetting } from '../types/corpus.types';
import { Q_COLORS, SEED_QUEUES, SEED_ALERTS } from '../consts/saved-searches.consts';
import { Action, AppState, PaneWidths } from '../types/app.types';
import { CLOSED_CHAT, FR_VARIANT } from '../consts/app.consts';

/**
 * Global application store — the prototype's `App` state + `dispatch`,
 * kept as one reducer-style action vocabulary so every view (and the DOM-level
 * keyboard / tour engines) talks to the app the same way.
 */
@Injectable({ providedIn: 'root' })
export class AppStore {
  private _toast = inject(ToastService);

  public readonly $st = signal<AppState>(null as any);

  /* ----- layout state (not part of shareable app state) ----- */
  public readonly $usrOpen = signal(true);
  public readonly $chatOpen = signal(true);
  public readonly $resOpen = signal(true);
  public readonly $filOpen = signal(false);
  public readonly $navMini = signal<boolean>(readLS('st.navMini', false));
  public readonly $pw = signal<PaneWidths>({
    usr: 290,
    chat: 340,
    res: 300,
    fil: 334,
    nav: 234,
    ...readLS('st.paneW', {}),
  });
  public readonly $notifs = signal<Notification[]>([]);
  public readonly $reload = signal(0);
  /** filters actually applied to the results (the sidebar edits a draft until "apply") */
  public readonly $cxApplied = signal<{ f: any; m: any } | null>(null);

  /* ----- derived ----- */
  public readonly $cxOn = computed(() => !!(this.$st()?.cxRan && FR_VARIANT === 'sidebar'));
  /** state as seen by results/conversation: with the applied (not draft) filters */
  public readonly $stA = computed<AppState>(() => {
    const s = this.$st(),
      a = this.$cxApplied();
    return a ? { ...s, cxFilters: a.f, cxModes: a.m } : s;
  });
  /** visible chats: app + selected target (a target must be picked) */
  public readonly $visibleChats = computed<Chat[]>(() => {
    const s = this.$st();
    if (!s || !s.subjectId) {
      return [];
    }
    return D.chats.filter((c) => appHas(s.appId, c.appId) && c.owner === s.subjectId && chatInRange(c, s.range));
  });
  public readonly $searchChats = computed<Chat[]>(() => {
    const s = this.$st();
    if (!s || s.appId === 'none') {
      return [];
    }
    return D.chats.filter((c) => appHas(s.appId, c.appId) && chatInRange(c, s.range));
  });
  public readonly $activeChat = computed<Chat | null>(() => {
    const s = this.$st();
    return (s && s.activeChat && D.chatById[s.activeChat]) || null;
  });

  /** call once the corpus is loaded */
  public init(): void {
    const savedDefaultApp = readLS('st.defaultApp', 'none');
    const savedTz = readLS<TzSetting>('st.tz', { mode: 'zone', zone: 'il', offset: 3 });
    const savedSubject = readLS<string | null>('st.subject', null);
    const savedPinChats = readLS<string[]>('st.pinChats', []);
    const savedPinUsers = readLS<string[]>('st.pinUsers', []);
    const hp: Record<string, string> = {};
    (location.hash || '')
      .replace(/^#/, '')
      .split('&')
      .forEach((kv) => {
        const i = kv.indexOf('=');
        if (i > 0) {
          try {
            hp[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
          } catch {
            /* bad uri */
          }
        }
      });
    const hpChat = hp['c'] && D.chatById[hp['c']] ? hp['c'] : null;
    const hpSubj = hp['u'] && D.subjectById[hp['u']] ? hp['u'] : null;
    tzState.offset = savedTz.offset;
    this.$notifs.set(D.notifications);
    this.$st.set({
      page: 'chats',
      appId: hp['app'] && (hp['app'] === 'all' || D.appById[hp['app']]) ? hp['app'] : savedDefaultApp,
      defaultApp: savedDefaultApp,
      cxAutoOpen: readLS('st.cxAutoOpen', false),
      usrAutoCollapse: readLS('st.usrAutoCollapse', true),
      smartSum: readLS('st.smartSum', 2),
      ssNav: null,
      tz: savedTz,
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
      range: D.dateRange,
      gsearch: '',
      listSearch: hp['ls'] || '',
      usrSearch: hp['us'] || '',
      activeChat: hpChat,
      subjectId: hpSubj || (savedSubject && D.subjectById[savedSubject] ? savedSubject : null),
      detailsOpen: false,
      detailsWide: false,
      chatSearchOpen: !!(hpChat && hp['cs']),
      chatSearch: hpChat ? hp['cs'] || '' : '',
      transOn: false,
      transId: null,
      markedMsg: null,
      viewer: null,
      pendingScroll: hpChat && hp['m'] ? hp['m'] : null,
      deepLinkMsg: hpChat && hp['m'] ? hp['m'] : null,
      wallpaper: true,
      pinChats: Array.isArray(savedPinChats) ? savedPinChats : [],
      pinUsers: Array.isArray(savedPinUsers) ? savedPinUsers : [],
    });
    this.$cxApplied.set({ f: this.$st().cxFilters, m: this.$st().cxModes });

    /* shareable link: a query in the URL runs immediately on load */
    const q = readQueryHash();
    if (q) {
      const ran = runQuery(q),
        ui = q._ui || {};
      this.$st.update((s) => ({
        ...s,
        page: 'chats',
        cx: q,
        cxRan: ran,
        cxOpen: true,
        cxKey: s.cxKey + 1,
        cxFilters: { ...emptyFilters(), ...(ui.filters || {}) },
        cxModes: { ...emptyModes(), ...(ui.modes || {}) },
        cxSort: ui.sort || 'hits',
      }));
      this.$cxApplied.set({ f: this.$st().cxFilters, m: this.$st().cxModes });
      this.$resOpen.set(true);
      this.$filOpen.set(false);
      this.push('החיפוש מהקישור הורץ · ' + ran.results.length + ' הודעות תואמות', 'link');
    }
  }

  /** last values the constructor's effects reacted to */
  private _last: { ran: any; subj: any; app: any } = { ran: undefined, subj: undefined, app: undefined };
  constructor() {
    /* applied filters follow the draft while the filter pane is closed, and reset on every new run */
    effect(() => {
      const s = this.$st();
      if (!s) {
        return;
      }
      const isFil = this.$filOpen();
      s.cxFilters;
      s.cxModes;
      if (!isFil) {
        untracked(() => this.$cxApplied.set({ f: s.cxFilters, m: s.cxModes }));
      }
    });
    effect(() => {
      const s = this.$st();
      if (!s) {
        return;
      }
      if (s.cxRan !== this._last.ran) {
        this._last.ran = s.cxRan;
        untracked(() => {
          this.$cxApplied.set({ f: s.cxFilters, m: s.cxModes });
          if (s.cxRan) {
            this.$resOpen.set(true);
            this.$filOpen.set(false);
          }
        });
      }
    });
    /* picking a user re-opens the chats column */
    effect(() => {
      const s = this.$st();
      if (!s) {
        return;
      }
      if (s.subjectId !== this._last.subj) {
        this._last.subj = s.subjectId;
        if (s.subjectId) {
          untracked(() => this.$chatOpen.set(true));
        }
      }
    });
    /* every search lives in the URL: complex/global (q=) + app, user, users-tab, chats-list, in-chat */
    effect(() => {
      const s = this.$st();
      if (!s) {
        return;
      }
      try {
        const m = /[#&]q=([^&]+)/.exec(location.hash || '');
        const parts: string[] = [];
        if (m) {
          parts.push('q=' + m[1]);
        }
        const add = (k: string, v: any) => {
          if (v) {
            parts.push(k + '=' + encodeURIComponent(v));
          }
        };
        add('app', s.appId !== 'none' ? s.appId : '');
        add('u', s.subjectId);
        add('us', s.usrSearch);
        add('ls', s.listSearch);
        add('c', s.activeChat);
        add('m', s.activeChat ? s.deepLinkMsg : '');
        add('cs', s.chatSearchOpen ? s.chatSearch : '');
        const h = parts.length ? '#' + parts.join('&') : '';
        if (h !== (location.hash || '')) {
          history.replaceState(null, '', location.pathname + location.search + h);
        }
      } catch {
        /* ignore */
      }
    });
    /* if the active chat is not in the visible app, drop it */
    effect(() => {
      const s = this.$st();
      if (!s || s.appId === this._last.app) {
        return;
      }
      this._last.app = s.appId;
      untracked(() => {
        if (s.appId === 'none') {
          if (s.subjectId || s.activeChat) {
            this.set({ subjectId: null, activeChat: null });
          }
          return;
        }
        const c = this.$activeChat();
        if (c && !appHas(s.appId, c.appId)) {
          this.set({ activeChat: null });
        }
      });
    });
    /* keep the client-side timezone shift in sync */
    effect(() => {
      const s = this.$st();
      if (s) {
        tzState.offset = s.tz.offset;
      }
    });
  }

  /* ---------- helpers ---------- */
  public push(text: string, icon = 'check', action?: { label: string; onClick: () => void }): void {
    this._toast.push(text, icon, action);
  }
  public set(patch: Partial<AppState>): void {
    this.$st.update((s) => ({ ...s, ...patch }));
  }
  public setPw(k: keyof PaneWidths, w: number): void {
    this.$pw.update((p) => {
      const n = { ...p, [k]: w };
      writeLS('st.paneW', n);
      return n;
    });
  }
  public setNavMini(v: boolean): void {
    writeLS('st.navMini', v);
    this.$navMini.set(v);
  }
  public setPanes(res: boolean, fil: boolean): void {
    this.$resOpen.set(res);
    this.$filOpen.set(fil);
  }
  /** revert the filter-pane draft to the applied filters */
  public revertDraft(): void {
    const a = this.$cxApplied();
    if (a) {
      this.set({ cxFilters: a.f, cxModes: a.m });
    }
  }
  public applyDraft(): void {
    const s = this.$st();
    this.$cxApplied.set({ f: s.cxFilters, m: s.cxModes });
    this.$filOpen.set(false);
    this.$resOpen.set(true);
    this.$reload.update((k) => k + 1);
  }
  public collapsePanes(): void {
    this.$usrOpen.set(false);
    this.$chatOpen.set(false);
    this.setNavMini(true);
  }
  private _reopenCxWindow(): void {
    try {
      ['st.cxwin', 'st.cxwin2'].forEach((k) => {
        const b = JSON.parse(localStorage.getItem(k) || '{}');
        localStorage.setItem(k, JSON.stringify({ ...b, min: false }));
      });
    } catch {
      /* ignore */
    }
  }

  /* ---------- unified dispatch ---------- */
  public dispatch = (a: Action): void => {
    const st = this.$st();
    switch (a.type) {
      case 'SET': {
        const { type, ...patch } = a;
        this.set(patch as any);
        break;
      }
      case 'SET_APP':
        if (a['appId'] === st.appId) {
          break;
        }
        writeLS('st.subject', null);
        writeQueryHash(null);
        this.$st.update((s) => ({
          ...s,
          cxRan: null,
          cx: defaultQuery(a['appId']),
          cxKey: s.cxKey + 1,
          cxEditId: null,
          gsearch: '',
          ssNav: null,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
        }));
        this.set({ ...CLOSED_CHAT, appId: a['appId'], subjectId: null, listSearch: '' });
        break;
      case 'SET_RANGE':
        this.$st.update((s) => {
          const inR = (c: Chat) => chatInRange(c, a['range']) && appHas(s.appId, c.appId);
          const isSubjOk = s.subjectId && D.chats.some((c) => c.owner === s.subjectId && inR(c));
          if (!isSubjOk && s.subjectId) {
            writeLS('st.subject', null);
          }
          return { ...s, ...CLOSED_CHAT, range: a['range'], ...(isSubjOk ? {} : { subjectId: null }) };
        });
        this.push('התאריכים עודכנו · נטענים רק משתמשים וצ׳אטים עם הודעות בטווח', 'calendar');
        break;
      case 'OPEN_CHAT':
        if (a['toggle'] && st.activeChat === a['chatId']) {
          this.set({ ...CLOSED_CHAT, ssNav: null });
          break;
        }
        if (st.usrAutoCollapse && !this.$cxOn()) {
          this.$chatOpen.set(false);
        }
        this.set({
          activeChat: a['chatId'],
          chatSearch: '',
          chatSearchOpen: false,
          markedMsg: null,
          transOn: false,
          detailsWide: false,
          pendingScroll: null,
          ssNav: st.ssNav && st.ssNav.chatId === a['chatId'] ? st.ssNav : null,
        });
        break;
      case 'OPEN_MESSAGE':
        if (a['fromGlobal']) {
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
          activeChat: a['chatId'],
          subjectId: ownerOf(a['chatId']),
          pendingScroll: a['msgId'],
          gsearch: '',
          chatSearch: a['query'] || '',
          chatSearchOpen: !!a['query'],
          markedMsg: a['msgId'],
        });
        break;
      case 'OPEN_NOTIF':
        this.$notifs.update((ns) => ns.map((n) => (n.id === a['notif'].id ? { ...n, unread: false } : n)));
        this.set({
          activeChat: a['notif'].chatId,
          subjectId: ownerOf(a['notif'].chatId),
          pendingScroll: a['notif'].targetMsg,
          markedMsg: a['notif'].targetMsg,
          chatSearchOpen: false,
          chatSearch: '',
        });
        this.push('נפתח מתוך התראה · ההודעה מסומנת', 'bell');
        break;
      case 'READ_ALL_NOTIFS':
        this.$notifs.update((ns) => ns.map((n) => ({ ...n, unread: false })));
        break;
      case 'SET_TZ':
        tzState.offset = a['tz'].offset;
        writeLS('st.tz', a['tz']);
        this.set({ tz: a['tz'] });
        this.push('אזור הזמן שונה ל' + tzLabel(a['tz']) + ' · כל השעות מוצגות מחדש', 'clock');
        break;
      case 'SS_GO': {
        const it = a['nav'].items[Math.max(0, a['i'])];
        this.$st.update((s) => ({
          ...s,
          page: 'chats',
          activeChat: a['nav'].chatId,
          ssNav: { ...a['nav'], i: Math.max(0, a['i']), tick: Date.now() },
          pendingScroll: s.activeChat === a['nav'].chatId ? s.pendingScroll : it.id,
          chatSearchOpen: false,
          chatSearch: '',
          detailsWide: false,
          transOn: s.activeChat === a['nav'].chatId ? s.transOn : false,
        }));
        break;
      }
      case 'SS_STEP':
        this.$st.update((s) => {
          const n = s.ssNav;
          if (!n) {
            return s;
          }
          const i = (n.i + a['d'] + n.items.length) % n.items.length;
          return { ...s, ssNav: { ...n, i, tick: Date.now() } };
        });
        break;
      case 'SS_CLOSE':
        this.set({ ssNav: null });
        break;
      case 'SET_SMART_SUM':
        writeLS('st.smartSum', a['days']);
        this.set({ smartSum: a['days'] });
        break;
      case 'SET_USR_COLLAPSE':
        writeLS('st.usrAutoCollapse', a['on']);
        this.set({ usrAutoCollapse: a['on'] });
        break;
      case 'SET_CX_AUTO':
        writeLS('st.cxAutoOpen', a['on']);
        this.set({ cxAutoOpen: a['on'] });
        break;
      case 'SET_DEFAULT_APP':
        writeLS('st.defaultApp', a['appId']);
        this.set({ defaultApp: a['appId'], appId: a['appId'] });
        this.push('ברירת המחדל עודכנה · ' + D.appById[a['appId']].name + ' ייטען בכל כניסה', 'check');
        break;
      case 'SAVE_SEARCH': {
        const s = {
          id: 's' + Date.now(),
          pinned: false,
          created: 'היום',
          lastRun: 'עכשיו',
          hits: 0,
          contacts: [],
          rooms: [],
          ...a['search'],
        };
        this.$st.update((x) => ({
          ...x,
          savedSearches: [s, ...x.savedSearches],
          cxEditId: a['keepEdit'] === false ? x.cxEditId : s.id,
        }));
        this.push('החיפוש “' + s.name + '” נשמר בפרופיל', 'star');
        break;
      }
      case 'UPDATE_SEARCH':
        this.$st.update((x) => ({
          ...x,
          savedSearches: x.savedSearches.map((s) => (s.id === a['id'] ? { ...s, ...a['patch'] } : s)),
        }));
        this.push('החיפוש “' + (a['patch'].name || '') + '” עודכן', 'save');
        break;
      case 'EDIT_SEARCH': {
        const q = {
          appId: a['search'].appId,
          contacts: a['search'].contacts || [],
          rooms: a['search'].rooms || [],
          tree: a['search'].tree,
          name: a['search'].name,
        };
        this._reopenCxWindow();
        this.$st.update((s) => ({
          ...s,
          page: 'chats',
          cx: q,
          cxOpen: true,
          cxKey: s.cxKey + 1,
          cxEditId: s.savedSearches.some((x) => x.id === a['search'].id) ? a['search'].id : null,
        }));
        this.push('“' + a['search'].name + '” נפתח לעריכה בחלון החיפוש המורכב', 'filter');
        break;
      }
      case 'RENAME_SEARCH':
        this.$st.update((x) => ({
          ...x,
          savedSearches: x.savedSearches.map((s) => (s.id === a['id'] ? { ...s, name: a['name'] } : s)),
        }));
        break;
      case 'PIN_SEARCH':
        this.$st.update((x) => ({
          ...x,
          savedSearches: x.savedSearches.map((s) => (s.id === a['id'] ? { ...s, pinned: !s.pinned } : s)),
        }));
        break;
      case 'DUP_SEARCH': {
        const isExt = !!a['search'];
        const src = a['search'] || st.savedSearches.find((s) => s.id === a['id']);
        if (!src) {
          break;
        }
        const { owner, shared, subs, ...base } = src;
        this.$st.update((x) => ({
          ...x,
          savedSearches: [
            {
              ...base,
              id: 's' + Date.now(),
              name: isExt ? src.name : src.name + ' — עותק',
              pinned: false,
              created: 'היום',
              lastRun: '—',
            },
            ...x.savedSearches,
          ],
        }));
        this.push(isExt ? '“' + src.name + '” שוכפל לחיפושים שלי' : 'החיפוש שוכפל', 'copy');
        break;
      }
      case 'DELETE_SEARCH':
        this.$st.update((x) => ({
          ...x,
          savedSearches: x.savedSearches.filter((s) => s.id !== a['id']),
          alerts: x.alerts.filter((al) => al.searchId !== a['id']),
        }));
        this.push('החיפוש השמור נמחק');
        break;
      case 'TOGGLE_PIN_CHAT': {
        const c = D.chatById[a['chatId']],
          isOn = st.pinChats.includes(a['chatId']);
        const next = isOn ? st.pinChats.filter((id) => id !== a['chatId']) : [a['chatId'], ...st.pinChats];
        writeLS('st.pinChats', next);
        this.set({ pinChats: next });
        this.push(
          isOn
            ? 'ההצמדה בוטלה · “' + (c ? c.title : '') + '” חוזר למקומו לפי זמן'
            : '“' + (c ? c.title : '') + '” הוצמד · יופיע ראשון ברשימה',
          'pin',
        );
        break;
      }
      case 'TOGGLE_PIN_USER': {
        const u = D.subjectById[a['id']],
          isOn = st.pinUsers.includes(a['id']);
        const next = isOn ? st.pinUsers.filter((id) => id !== a['id']) : [a['id'], ...st.pinUsers];
        writeLS('st.pinUsers', next);
        this.set({ pinUsers: next });
        this.push(
          isOn ? 'ההצמדה בוטלה · ' + (u ? u.name : '') : (u ? u.name : '') + ' הוצמד · יופיע ראשון ברשימת המשתמשים',
          'pin',
        );
        break;
      }
      case 'PICK_SUBJECT': {
        const s = D.subjectById[a['id']];
        if (!s) {
          break;
        }
        if (a['toggle'] && st.subjectId === a['id']) {
          writeLS('st.subject', null);
          this.set({ ...CLOSED_CHAT, subjectId: null, listSearch: '' });
          this.push('הבחירה במשתמש ' + s.name + ' בוטלה', 'user');
          break;
        }
        writeLS('st.subject', a['id']);
        if (st.usrAutoCollapse) {
          this.$usrOpen.set(false);
        }
        this.set({ ...CLOSED_CHAT, subjectId: a['id'], listSearch: '' });
        const n = s.chatIds.filter((id) => {
          const c = D.chatById[id];
          return c && appHas(st.appId, c.appId) && chatInRange(c, st.range);
        }).length;
        this.push('נבחר המשתמש ' + s.name + ' · ' + n + ' צ׳אטים נטענו', 'user');
        break;
      }
      case 'RESET_ALL':
        writeLS('st.subject', null);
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
          cxKey: st.cxKey + 1,
          cxEditId: null,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
          gsearch: '',
          listSearch: '',
          usrSearch: '',
          deepLinkMsg: null,
        });
        this.$cxApplied.set({ f: this.$st().cxFilters, m: this.$st().cxModes });
        break;
      case 'CLEAR_SUBJECT':
        writeLS('st.subject', null);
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
        this._reopenCxWindow();
        this.$st.update((s) => ({
          ...s,
          page: 'chats',
          cxOpen: true,
          cx: s.cx || defaultQuery(s.appId),
          cxKey: s.cxKey + 1,
        }));
        break;
      case 'CLOSE_CX':
        this.set({ cxOpen: false });
        break;
      case 'RUN_CX': {
        const q = a['cx'] || st.cx || defaultQuery(st.appId);
        const ran = runQuery(q);
        writeQueryHash(q, { filters: null, modes: null, sort: 'hits' });
        const isSwitched = q.appId && q.appId !== st.appId;
        this.set({
          cx: q,
          cxRan: ran,
          page: 'chats',
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
          ...(isSwitched ? { appId: q.appId } : {}),
        });
        this.push(
          ran.results.length +
            ' הודעות תואמות · התוצאות מוצגות ברשימת הצ׳אטים' +
            (isSwitched ? ' · עברנו ל' + (D.appById[q.appId] ? D.appById[q.appId].name : q.appId) : ''),
          'filter',
        );
        break;
      }
      case 'TOGGLE_CXF':
        this.$st.update((s) => {
          const cur: string[] = (s.cxFilters || emptyFilters())[a['cat']] || [];
          const next = cur.includes(a['value']) ? cur.filter((v) => v !== a['value']) : [...cur, a['value']];
          const filters = { ...(s.cxFilters || emptyFilters()), [a['cat']]: next };
          if (s.cx) {
            writeQueryHash(s.cx, { filters, modes: s.cxModes, sort: s.cxSort });
          }
          return { ...s, cxFilters: filters };
        });
        break;
      case 'SET_CXPERIOD':
        this.$st.update((s) => {
          const filters = { ...emptyFilters(), ...(s.cxFilters || {}), period: a['period'] };
          if (s.cx) {
            writeQueryHash(s.cx, { filters, modes: s.cxModes, sort: s.cxSort });
          }
          return { ...s, cxFilters: filters };
        });
        break;
      case 'SET_CXMODE':
        this.$st.update((s) => {
          const modes = { ...(s.cxModes || emptyModes()), [a['cat']]: a['mode'] };
          if (s.cx) {
            writeQueryHash(s.cx, { filters: s.cxFilters, modes, sort: s.cxSort });
          }
          return { ...s, cxModes: modes };
        });
        break;
      case 'SET_CXSORT':
        this.$st.update((s) => {
          if (s.cx) {
            writeQueryHash(s.cx, { filters: s.cxFilters, modes: s.cxModes, sort: a['sort'] });
          }
          return { ...s, cxSort: a['sort'] };
        });
        break;
      case 'CLEAR_CXF':
        this.$st.update((s) => {
          if (s.cx) {
            writeQueryHash(s.cx, { filters: null, modes: null, sort: s.cxSort });
          }
          return { ...s, cxFilters: emptyFilters(), cxModes: emptyModes() };
        });
        break;
      case 'RUN_TEXT': {
        const text = (a['text'] || '').trim();
        if (!text) {
          break;
        }
        const q = textQuery(text, st.appId),
          ran = runQuery(q);
        writeQueryHash(q, { filters: null, modes: null, sort: 'hits' });
        this.set({
          cx: q,
          cxRan: ran,
          page: 'chats',
          gsearch: text,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
        });
        this.push(ran.results.length + ' הודעות תואמות “' + text + '” · התוצאות ברשימת הצ׳אטים', 'search');
        break;
      }
      case 'OPEN_CX_MESSAGE': {
        const text = (a['text'] || '').trim();
        if (!text) {
          break;
        }
        const q = textQuery(text, st.appId),
          ran = runQuery(q);
        writeQueryHash(q, { filters: null, modes: null, sort: 'hits' });
        this.set({
          cx: q,
          cxRan: ran,
          page: 'chats',
          gsearch: text,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
          activeChat: a['chatId'],
          subjectId: ownerOf(a['chatId']),
          pendingScroll: a['msgId'],
          markedMsg: a['msgId'],
          chatSearchOpen: false,
          chatSearch: '',
          detailsWide: false,
        });
        this.push(ran.results.length + ' הודעות תואמות “' + text + '” · נווט בין ההתאמות בצ׳אט', 'filter');
        break;
      }
      case 'DETACH_SEARCH':
        this.set({ cxEditId: null });
        this.push('העריכה נותקה — התנאים נשארו כחיפוש לא שמור', 'filter');
        break;
      case 'NEW_CX':
        writeQueryHash(null);
        this.$st.update((s) => ({
          ...s,
          page: 'chats',
          cxOpen: true,
          cxEditId: null,
          cxRan: null,
          cx: defaultQuery(s.appId),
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
          activeChat: a['chatId'],
          subjectId: ownerOf(a['chatId']),
          pendingScroll: a['msgId'],
          markedMsg: null,
          chatSearchOpen: false,
          chatSearch: '',
          detailsWide: false,
          gsearch: '',
        });
        break;
      case 'LOAD_SEARCH': {
        const q = {
          appId: st.appId,
          contacts: a['search'].contacts || [],
          rooms: a['search'].rooms || [],
          tree: a['search'].tree,
          name: a['search'].name,
        };
        const ran = runQuery(q);
        writeQueryHash(q, { filters: null, modes: null, sort: 'hits' });
        this.$st.update((s) => ({
          ...s,
          page: 'chats',
          cx: q,
          cxRan: ran,
          cxOpen: s.cxAutoOpen ? true : s.cxOpen,
          cxKey: s.cxKey + 1,
          cxEditId: s.savedSearches.some((x) => x.id === a['search'].id) ? a['search'].id : null,
          cxFilters: emptyFilters(),
          cxModes: emptyModes(),
          cxSort: 'hits',
        }));
        this.push('נטען החיפוש “' + a['search'].name + '” · ' + ran.results.length + ' הודעות', 'filter');
        break;
      }
      case 'ADD_ALERT':
        this.$st.update((x) => ({ ...x, alerts: [{ ...a['alert'], id: 'a' + Date.now() }, ...x.alerts] }));
        this.push('ההתראה נוצרה', 'bell');
        break;
      case 'UPDATE_ALERT':
        this.$st.update((x) => ({ ...x, alerts: x.alerts.map((al) => (al.id === a['alert'].id ? a['alert'] : al)) }));
        this.push('ההתראה עודכנה', 'bell');
        break;
      case 'TOGGLE_ALERT':
        this.$st.update((x) => ({
          ...x,
          alerts: x.alerts.map((al) => (al.id === a['id'] ? { ...al, active: !al.active } : al)),
        }));
        break;
      case 'DELETE_ALERT':
        this.$st.update((x) => ({ ...x, alerts: x.alerts.filter((al) => al.id !== a['id']) }));
        this.push('ההתראה נמחקה');
        break;
      case 'NAV_CHAT': {
        const list = this.$visibleChats();
        const idx = list.findIndex((c) => c.id === st.activeChat);
        const next = list[(idx + a['dir'] + list.length) % list.length];
        if (next) {
          this.dispatch({ type: 'OPEN_CHAT', chatId: next.id });
        }
        break;
      }
      case 'TOGGLE_DETAILS':
        if (!st.detailsOpen && window.innerWidth <= 1240) {
          this.$usrOpen.set(false);
        }
        this.set({ detailsOpen: !st.detailsOpen, detailsWide: false });
        break;
      case 'CLOSE_DETAILS':
        this.set({ detailsOpen: false, detailsWide: false });
        break;
      case 'TOGGLE_CHAT_SEARCH':
        this.set({ chatSearchOpen: !st.chatSearchOpen, chatSearch: st.chatSearchOpen ? '' : st.chatSearch });
        break;
      case 'OPEN_VIEWER':
        this.set({ viewer: { chatId: a['chatId'], fileId: a['fileId'], att: a['att'] || null } });
        break;
      case 'CLOSE_VIEWER':
        this.set({ viewer: null });
        break;
      case 'SCROLL_TO_MSG':
        this.set({
          activeChat: a['chatId'],
          subjectId: ownerOf(a['chatId']),
          pendingScroll: a['msgId'],
          markedMsg: a['msgId'],
        });
        break;
      case 'OPEN_FROM_SEARCH':
        this.set({
          page: 'chats',
          activeChat: a['chatId'],
          subjectId: ownerOf(a['chatId']),
          pendingScroll: a['msgId'],
          markedMsg: a['msgId'],
          chatSearchOpen: false,
          chatSearch: '',
        });
        this.push('נפתח מתוך חיפוש מורכב · ההודעה מסומנת', 'filter');
        break;
      case 'REQUEST_FILE':
        this.push('נשלחה בקשה לקובץ “' + a['name'] + '” · בקשה חד-כיוונית', 'request');
        break;
      case 'MARK_MSG':
        this.set({ markedMsg: st.markedMsg === a['msgId'] ? null : a['msgId'] });
        break;
      case 'TOAST':
        this.push(a['text'], a['icon'] || 'check');
        break;
      case 'Q_SEEN': {
        const at = STQ.now();
        this.$st.update((s) => {
          const o = { ...s.qSeen };
          a['ids'].forEach((id: string) => {
            o[id] = { by: 'me', at };
          });
          return { ...s, qSeen: o };
        });
        this.push(
          a['ids'].length > 1
            ? a['ids'].length + ' פריטים סומנו כנראו · יצאו מהתור לכל הצוות'
            : 'סומן כנראה · יצא מהתור לכל הצוות',
          'check',
        );
        break;
      }
      case 'Q_UNSEEN':
        this.$st.update((s) => {
          const o = { ...s.qSeen };
          delete o[a['id']];
          return { ...s, qSeen: o };
        });
        this.push('הפריט הוחזר לתור', 'queue');
        break;
      case 'OPEN_Q':
        this.set({ page: 'queues', qFocus: a['q'] ? { q: a['q'], t: Date.now() } : null });
        break;
      case 'OPEN_Q_MSG':
        this.set({
          page: 'chats',
          activeChat: a['chatId'],
          subjectId: ownerOf(a['chatId']),
          pendingScroll: a['msgId'],
          markedMsg: a['msgId'],
          chatSearchOpen: false,
          chatSearch: '',
        });
        this.push('נפתח מתוך תור · ההודעה מסומנת', 'queue');
        break;
      case 'TOGGLE_QUEUE': {
        const ex = st.queues.find((q) => q.searchId === a['search'].id);
        if (ex) {
          this.$st.update((s) => ({
            ...s,
            queues: s.queues.map((q) => (q.id === ex.id ? { ...q, active: !q.active } : q)),
          }));
          this.push(ex.active ? 'התור הושבת · הודעות חדשות לא ייכנסו אליו' : 'התור הופעל מחדש', 'queue');
        } else {
          this.$st.update((s) => ({
            ...s,
            queues: [
              ...s.queues,
              {
                id: 'q' + Date.now(),
                searchId: a['search'].id,
                name: a['search'].name,
                col: Q_COLORS[s.queues.length % Q_COLORS.length],
                mine: !a['search'].shared,
                owner: a['search'].owner,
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
export function copyMsgDetails(m: any, chat: Chat): void {
  const p: any = D.P[m.sender];
  const txt = `צ׳אט: ${chat.title}\nאפליקציה: ${chat.app.name}\nשולח: ${p?.origName || p?.name}\nזמן: ${TZ(m.t)}\nתוכן: ${m.text || (m.attach ? m.attach.name : '')}\nמזהה: ${m.id}`;
  navigator.clipboard?.writeText(txt);
}
