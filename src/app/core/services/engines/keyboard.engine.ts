// @ts-nocheck
/* Ported verbatim from the Smalltalk prototype: a framework-free DOM layer that talks to the app through
   window.STState / STDispatch / STData (set up by LegacyBridge). The Remez agent parts are removed. */
import { KBD_SPEC } from '@core/consts/keyboard.consts';

(window as any).KBD_SPEC = KBD_SPEC;
let isStarted = false;
export function startKeyboard(): void {
  if (isStarted) {
    return;
  }
  isStarted = true;
  const SPEC = window.KBD_SPEC || [];
  const $ = (s, r) => (r || document).querySelector(s),
    $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const vis = (el) =>
    !!(el && el.isConnected && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  const isField = (t) =>
    !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const disp = (a) => window.STDispatch && window.STDispatch(a);
  const st = () => window.STState || {};
  const D = () => window.STData;
  const toast = (t, i) => disp({ type: 'TOAST', text: t, icon: i || 'info' });
  const stop = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const after = (f, ms) => setTimeout(f, ms || 90);

  const GEN =
    'button:not([disabled]),[role="button"],input:not([type="hidden"]):not([disabled]),select,textarea,a,.dropdown-app-item,[tabindex="0"]';
  const gen = (r) => {
    const l = $$(GEN, r).filter(vis),
      s = new Set(l);
    return l.filter((el) => {
      for (let p = el.parentElement; p && p !== r; p = p.parentElement) {
        if (s.has(p)) {
          return false;
        }
      }
      return true;
    });
  };
  const firstOn = (l, cls) =>
    Math.max(
      0,
      l.findIndex((el) => el.classList.contains(cls)),
    );

  const ZONES = [
    {
      id: 'nav',
      label: 'ניווט',
      root: () => $('.navigation-drawer'),
      items: (r) => $$('.navigation-drawer-item, .navigation-drawer-sub', r),
      def: (l) => firstOn(l, 'on'),
    },
    {
      id: 'top',
      label: 'סרגל עליון',
      axis: 'x',
      real: true,
      root: () => $('.top-bar'),
      items: (r) =>
        $$(
          ':scope > .app-picker-trigger, :scope > .date-range, .global-search input, .global-search-inline .global-search-button, :scope > .icon-button, :scope > button',
          r,
        ).filter(vis),
      def: (l) =>
        Math.max(
          0,
          l.findIndex((el) => el.tagName === 'INPUT'),
        ),
    },
    {
      id: 'usr',
      label: 'משתמשים',
      root: () => $('.pane-list.subjects'),
      items: (r) => $$('.subject-row', r),
      def: (l) => firstOn(l, 'on'),
      search: (r) => $('.subject-search input', r),
    },
    {
      id: 'chat',
      label: 'צ׳אטים',
      root: () => $$('.pane-zone .pane-list:not(.subjects)').find(vis),
      items: (r) => $$('.chat-row:not(.skeleton-row), .section-toggle', r),
      def: (l) => firstOn(l, 'active'),
      search: (r) => $('input', r),
    },
    { id: 'fil', label: 'סינון', real: true, root: () => $('.filter-sidebar'), items: gen },
    {
      id: 'convo',
      label: 'שיחה',
      root: () => {
        const p = $('.pane-conversation');
        return p && $('.conversation-scroll', p) ? p : null;
      },
      items: (r) => $$('.message-row', r),
      def: (l, r) => {
        const sc = $('.conversation-scroll', r);
        if (!sc) {
          return l.length - 1;
        }
        const b = sc.getBoundingClientRect();
        for (let i = l.length - 1; i >= 0; i--) {
          const q = l[i].getBoundingClientRect();
          if (q.top < b.bottom - 10 && q.bottom > b.top) {
            return i;
          }
        }
        return l.length - 1;
      },
    },
    { id: 'det', label: 'פרטי צ׳אט', real: true, root: () => $('.details-slot.on'), items: gen },
    {
      id: 'qb',
      label: 'תורים',
      root: () => $('.queue-board'),
      items: (r) =>
        $$(
          '.queue-card:not(.skeleton-queue-card), .queue-dense-card:not(.skeleton-queue-dense-card), .queue-rail',
          r,
        ).filter(vis),
      def: (l) =>
        Math.max(
          0,
          l.findIndex((el) => el.classList.contains('on')),
        ),
    },
    { id: 'qpn', label: 'שיחה בתור', real: true, root: () => $('.queue-panel'), items: gen },
    { id: 'page', label: 'עמוד', real: true, root: () => ($('.top-bar') ? null : $('.main')), items: gen },
  ];
  const Z = Object.fromEntries(ZONES.map((z) => [z.id, z]));
  const S = { zone: null, idx: {}, key: {}, kb: false, pop: null, popIdx: -1, lastChat: undefined };
  const root = (id) => {
    const z = Z[id],
      r = z && z.root();
    return r && vis(r) ? r : null;
  };
  const avail = () => ZONES.filter((z) => root(z.id));
  const items = (id) => {
    const r = root(id);
    return r ? Z[id].items(r) : [];
  };
  const zoneOf = (t) => {
    if (!t || !t.nodeType) {
      return null;
    }
    const z = ZONES.find((z) => {
      const r = root(z.id);
      return r && r.contains(t);
    });
    return z ? z.id : null;
  };
  const keyOf = (el) =>
    el
      ? el.dataset.chatId ||
        el.dataset.messageId ||
        el.dataset.cardKey ||
        (el.parentElement && el.parentElement.dataset.cardKey) ||
        null
      : null;
  /* queues board: jump to the visually adjacent column, keeping the vertical position */
  function qbCol(dir, l, i) {
    const cur = l[i] || l[0];
    if (!cur) {
      return;
    }
    const bd = $('.queue-board'),
      cols = $$('[data-queue-column]', bd).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    let ci = cols.findIndex((c) => c.contains(cur)),
      y = cur.getBoundingClientRect().top,
      best = null;
    for (let k = ci + dir; k >= 0 && k < cols.length && !best; k += dir) {
      let bd2 = 1e9;
      l.forEach((el) => {
        if (cols[k].contains(el)) {
          const d = Math.abs(el.getBoundingClientRect().top - y);
          if (d < bd2) {
            bd2 = d;
            best = el;
          }
        }
      });
    }
    if (best) {
      setCur('qb', l.indexOf(best), l);
    }
  }

  function curIdx(id, l) {
    l = l || items(id);
    if (!l.length) {
      return -1;
    }
    const k = S.key[id];
    if (k) {
      const i = l.findIndex((el) => keyOf(el) === k);
      if (i >= 0) {
        return i;
      }
    } else if (S.idx[id] != null) {
      return Math.min(S.idx[id], l.length - 1);
    }
    return Z[id].def ? Math.min(l.length - 1, Z[id].def(l, root(id))) : 0;
  }
  function scroller(el) {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) {
        return p;
      }
    }
    return null;
  }
  function qbReveal(el) {
    const bd = $('.queue-board'),
      col = el.closest('[data-queue-column]');
    if (!bd || !col) {
      return;
    }
    const r = col.getBoundingClientRect(),
      b = bd.getBoundingClientRect();
    if (r.left < b.left) {
      bd.scrollLeft -= b.left - r.left + 8;
    } else if (r.right > b.right) {
      bd.scrollLeft += r.right - b.right + 8;
    }
  }
  function ensureVisible(el, id) {
    if (id === 'qb') {
      qbReveal(el);
    }
    const sc = scroller(el);
    if (!sc) {
      return;
    }
    const a = sc.getBoundingClientRect(),
      b = el.getBoundingClientRect();
    const pad = id === 'convo' ? (st().chatSearchOpen ? 74 : 14) : id === 'usr' || id === 'chat' ? 34 : 6;
    if (b.top < a.top + pad || b.height > a.height - pad) {
      sc.scrollTop -= a.top + pad - b.top;
    } else if (b.bottom > a.bottom - 8) {
      sc.scrollTop += b.bottom - a.bottom + 8;
    }
  }
  function focusEl(el) {
    if (!el.matches('button,input,select,textarea,a[href],[tabindex]')) {
      el.setAttribute('tabindex', '-1');
    }
    el.focus();
  }
  function setCur(id, i, l, noScroll) {
    l = l || items(id);
    if (!l.length) {
      return;
    }
    i = Math.max(0, Math.min(l.length - 1, i));
    S.idx[id] = i;
    S.key[id] = keyOf(l[i]);
    if (!noScroll) {
      ensureVisible(l[i], id);
    }
    if (Z[id].real) {
      focusEl(l[i]);
    }
    paint();
  }
  function setZone(id, o) {
    o = o || {};
    if (!root(id)) {
      return;
    }
    const prev = S.zone;
    S.zone = id;
    const ae = document.activeElement;
    if (!Z[id].real && ae && ae !== document.body && !$('#kb-root').contains(ae)) {
      ae.blur();
    }
    if (Z[id].real && !o.noFocus) {
      const l = items(id),
        i = curIdx(id, l);
      l[i] && focusEl(l[i]);
    }
    paint();
    if (o.flash !== false && prev !== id) {
      flash();
    }
  }
  function fallback() {
    const s = st();
    for (const id of [
      s.page === 'queues' && 'qb',
      s.activeChat && 'convo',
      s.subjectId && 'chat',
      'usr',
      'chat',
      'page',
      'top',
    ]) {
      if (id && root(id)) {
        return id;
      }
    }
    return null;
  }
  function ensureZone() {
    if (!S.zone || !root(S.zone)) {
      S.zone = fallback();
    }
    return S.zone;
  }
  function cycle(d) {
    const a = avail();
    if (!a.length) {
      return;
    }
    let i = a.findIndex((z) => z.id === S.zone);
    i = i < 0 ? 0 : (i + d + a.length) % a.length;
    setZone(a[i].id);
  }
  function kbOn() {
    if (!S.kb) {
      S.kb = true;
      document.body.classList.add('keyboard-on');
    }
    sched();
  }

  /* ---------- popups (.dd dropdowns, context menus) ---------- */
  const popup = () => {
    const p = $$('.context-menu,.dropdown').filter(vis);
    return p[p.length - 1] || null;
  };
  const popItems = (p) =>
    p.matches('.context-menu') ? $$('.context-menu-item:not(.disabled)', p) : gen(p).filter((el) => !isField(el));
  function closeDD() {
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  }
  function popKey(e, p) {
    const k = e.key,
      l = popItems(p),
      n = l.length;
    if ((k === 'ArrowDown' || k === 'ArrowUp') && n) {
      if (e.target.type === 'date' || e.target.type === 'number') {
        return;
      }
      stop(e);
      kbOn();
      const d = k === 'ArrowDown' ? 1 : -1;
      S.popIdx = S.popIdx < 0 ? (d > 0 ? 0 : n - 1) : (S.popIdx + d + n) % n;
      ensureVisible(l[S.popIdx]);
      paint();
      return;
    }
    if ((k === 'Enter' || (k === ' ' && !isField(e.target))) && S.popIdx >= 0 && l[S.popIdx]) {
      stop(e);
      kbOn();
      l[S.popIdx].click();
      return;
    }
    if (k === 'Escape' && p.matches('.dropdown')) {
      stop(e);
      kbOn();
      closeDD();
    }
  }

  /* ---------- message helpers ---------- */
  function curMsg() {
    const l = items('convo'),
      el = l[curIdx('convo', l)];
    if (!el) {
      return null;
    }
    const c = D().chats.find((x) => x.id === st().activeChat);
    if (!c) {
      return null;
    }
    for (const d of c.days) {
      const m = d.msgs.find((x) => x.id === el.dataset.messageId);
      if (m) {
        return { m, c, el };
      }
    }
    return null;
  }
  const needMsg = (f) => () => {
    const x = curMsg();
    if (!x) {
      toast('פתחו צ׳אט ובחרו הודעה קודם');
      return;
    }
    f(x);
  };
  const clip = (t, msg) => {
    navigator.clipboard && navigator.clipboard.writeText(t);
    toast(msg, 'copy');
  };
  const msgMark = needMsg(({ m }) => disp({ type: 'MARK_MESSAGE', msgId: m.id }));
  const msgLink = needMsg(({ m, c }) => clip(`smalltalk://${c.app.id}/${c.id}/${m.id}`, 'הקישור להודעה הועתק'));
  const msgCopy = needMsg(({ m, c }) => {
    const P = D().people[m.sender] || {};
    clip(
      `צ׳אט: ${c.title}\nאפליקציה: ${c.app.name}\nשולח: ${P.originalName || P.name || ''}\nזמן: ${window.TIME_ZONE ? window.TIME_ZONE(m.t) : m.t}\nתוכן: ${m.text || (m.attach ? m.attach.name : '')}\nמזהה: ${m.id}`,
      'פרטי ההודעה הועתקו',
    );
  });
  function fireCtx(el) {
    const r = el.getBoundingClientRect();
    el.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: Math.round(r.left + Math.min(40, r.width / 2)),
        clientY: Math.round(Math.min(r.bottom - 4, innerHeight - 24)),
      }),
    );
  }
  function openAtt(row) {
    const a = $('.attachment:not(.locked), .document-peek, .play-button:not([disabled])', row);
    if (a) {
      a.click();
    } else {
      toast('אין להודעה הזו קובץ מצורף זמין');
    }
  }
  function pageConvo(d) {
    const sc = $('.pane-conversation .conversation-scroll');
    if (!sc) {
      return;
    }
    sc.scrollTop += d * sc.clientHeight * 0.85;
    requestAnimationFrame(() => {
      const l = items('convo'),
        b = sc.getBoundingClientRect();
      const i = l.findIndex((el) => el.getBoundingClientRect().top >= b.top + 10);
      setCur('convo', i < 0 ? l.length - 1 : i, l, true);
    });
  }

  /* ---------- actions ---------- */
  function clickSel(sel) {
    const el = $$(sel).find(vis);
    if (el) {
      el.click();
    } else {
      toast('הפעולה אינה זמינה במסך הזה');
    }
  }
  function focusGlobal() {
    const i = $('.top-bar .global-search input');
    if (!i) {
      toast('החיפוש הגלובלי זמין בעמוד הראשי');
      return;
    }
    S.zone = 'top';
    const l = items('top');
    S.idx.top = l.indexOf(i);
    i.focus();
    i.select();
    paint();
  }
  function zoneSearch() {
    const id = ensureZone();
    if (id === 'convo') {
      if (st().chatSearchOpen) {
        const i = $('.chat-search input');
        i && (i.focus(), i.select());
      } else {
        disp({ type: 'TOGGLE_CHAT_SEARCH' });
      }
      return;
    }
    const r = root(id),
      i = r && Z[id].search && Z[id].search(r);
    if (i) {
      i.focus();
      i.select();
    } else {
      focusGlobal();
    }
  }
  function navChat(d) {
    if (!st().subjectId) {
      toast('בחרו משתמש קודם');
      return;
    }
    disp({ type: 'NAVIGATE_CHAT', dir: d });
    after(() => {
      S.key.chat = st().activeChat;
      paint();
    });
  }
  function ensureApp(f) {
    if (!st().appId || st().appId === 'none') {
      disp({ type: 'SET_APP', appId: 'all' });
      after(f, 120);
    } else {
      f();
    }
  }
  const synth = (code, key) => () =>
    window.dispatchEvent(new KeyboardEvent('keydown', { code, key, altKey: true, bubbles: true }));
  const go = (page) => () => disp({ type: 'SET', page });

  function activate(id, el) {
    if (id === 'usr') {
      el.click();
      after(() => {
        if (st().subjectId && root('chat')) {
          S.idx.chat = null;
          S.key.chat = null;
          setZone('chat');
        }
      });
    } else if (id === 'chat') {
      const row = el.classList.contains('chat-row');
      el.click();
      if (row) {
        after(() => root('convo') && setZone('convo'), 140);
      }
    } else if (id === 'convo') {
      fireCtx($('.bubble', el) || el);
    } else if (id === 'qb') {
      el.click();
      if (!el.classList.contains('queue-rail')) {
        after(() => root('qpn') && setZone('qpn'), 180);
      }
    } else {
      el.click();
    }
  }
  function altMap(e) {
    const c = e.code;
    if (e.shiftKey) {
      return c === 'KeyC' ? msgCopy : c === 'KeyL' ? () => clickSel('.top-bar [title^="קישור לחיפוש"]') : null;
    }
    switch (c) {
      case 'KeyP':
        return () => P.toggle();
      case 'Slash':
        return () => H.toggle();
      case 'KeyG':
        return focusGlobal;
      case 'KeyS':
        return zoneSearch;
      case 'KeyX':
        return () => {
          if (!$('.top-bar')) {
            disp({ type: 'SET', page: 'chats' });
          }
          disp({ type: st().complexSearchOpen ? 'CLOSE_COMPLEX_SEARCH' : 'OPEN_COMPLEX_SEARCH' });
        };
      case 'KeyV':
        return () => clickSel('.global-search-inline .global-search-button:first-child');
      case 'KeyA':
        return () => clickSel('.top-bar .app-picker-trigger');
      case 'KeyD':
        return () => clickSel('.top-bar .date-range');
      case 'KeyO':
        return () => (st().activeChat ? disp({ type: 'TOGGLE_DETAILS' }) : toast('פתחו צ׳אט קודם'));
      case 'KeyT':
        return () => clickSel('.conversation-head [title^="תרגום"], .queue-panel [title^="תרגום"]');
      case 'KeyE':
        return queueSeen;
      case 'KeyM':
        return msgMark;
      case 'KeyL':
        return msgLink;
      case 'ArrowDown':
      case 'ArrowUp':
        return () => navChat(c === 'ArrowDown' ? 1 : -1);
      case 'Digit1':
        return go('chats');
      case 'Digit2':
        return go('profile');
      case 'Digit3':
        return go('queues');
    }
    return null;
  }

  function queueSeen() {
    const b = $('.queue-panel .queue-seen-all');
    if (b && vis(b)) {
      b.click();
      return;
    }
    if (S.zone === 'qb') {
      const l = items('qb'),
        el = l[curIdx('qb', l)],
        ok = el && $('.queue-mark-seen-button', el);
      if (ok) {
        ok.click();
        return;
      }
    }
    toast(st().page === 'queues' ? 'בחרו פריט בתור קודם' : 'זמין בעמוד התורים');
  }
  /* ---------- key handling ---------- */
  function zoneKey(e) {
    const id = ensureZone();
    if (!id) {
      return;
    }
    const z = Z[id],
      k = e.key,
      l = items(id),
      i = curIdx(id, l);
    if (k === 'Tab') {
      stop(e);
      kbOn();
      cycle(e.shiftKey ? -1 : 1);
      return;
    }
    if (id === 'qb' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      stop(e);
      kbOn();
      qbCol(k === 'ArrowLeft' ? -1 : 1, l, i);
      return;
    }
    if (id === 'chat' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      const el = l[i],
        tg = el && el.classList.contains('chat-row') && $('.smart-summary-toggle', el);
      if (tg) {
        stop(e);
        kbOn();
        if (tg.classList.contains('on') !== (k === 'ArrowLeft')) {
          tg.click();
        }
        after(() => {
          S.zone = 'chat';
          paint();
        }, 30);
      }
      return;
    }
    if (id === 'qpn' && k === 'Escape') {
      const x = $('.queue-panel [title^="סגור"]');
      if (x) {
        stop(e);
        kbOn();
        x.click();
        after(() => root('qb') && setZone('qb'), 180);
      }
      return;
    }
    const d =
      z.axis === 'x'
        ? k === 'ArrowLeft'
          ? 1
          : k === 'ArrowRight'
            ? -1
            : 0
        : k === 'ArrowDown'
          ? 1
          : k === 'ArrowUp'
            ? -1
            : 0;
    if (d) {
      stop(e);
      const isWas = S.kb;
      kbOn();
      setCur(id, i < 0 ? 0 : isWas ? i + d : i, l);
      return;
    }
    if (k === 'Home' || k === 'End') {
      stop(e);
      kbOn();
      setCur(id, k === 'Home' ? 0 : l.length - 1, l);
      return;
    }
    if (k === 'PageDown' || k === 'PageUp') {
      stop(e);
      kbOn();
      const dd = k === 'PageDown' ? 1 : -1;
      if (id === 'convo') {
        pageConvo(dd);
      } else {
        setCur(id, i + dd * 10, l);
      }
      return;
    }
    if (i < 0) {
      return;
    }
    const el = l[i],
      nativeBtn = z.real && document.activeElement === el && el.matches('button,a[href]');
    if (id === 'top' && k === 'ArrowDown' && el.matches('.app-picker-trigger,.date-range')) {
      stop(e);
      kbOn();
      el.click();
      return;
    }
    if (k === 'Enter') {
      if (nativeBtn) {
        kbOn();
        return;
      }
      stop(e);
      kbOn();
      activate(id, el);
      return;
    }
    if (k === ' ') {
      if (nativeBtn) {
        return;
      }
      stop(e);
      kbOn();
      if (id === 'convo') {
        openAtt(el);
      } else if (id === 'chat' || id === 'usr') {
        el.click();
      } else {
        activate(id, el);
      }
      return;
    }
    if (k === 'ContextMenu' || (k === 'F10' && e.shiftKey)) {
      stop(e);
      kbOn();
      fireCtx(id === 'convo' ? $('.bubble', el) || el : el);
    }
  }
  function inForeign(t) {
    if (!t || !t.closest || t === document.body || t === document.documentElement) {
      return false;
    }
    if (t.closest('#kb-root')) {
      return true;
    }
    const p = popup();
    if (p && p.contains(t)) {
      return false;
    }
    return !zoneOf(t);
  }
  function onKey(e) {
    if (e.isComposing) {
      return;
    }
    if (e.key === 'Alt') {
      if (!e.repeat) {
        armHints();
      }
      return;
    }
    hideHints();
    if (P.open) {
      P.key(e);
      return;
    }
    if (H.open) {
      if (e.key === 'Escape' || e.code === 'Slash' || (e.altKey && e.code === 'KeyP')) {
        stop(e);
        H.close();
        if (e.code === 'KeyP') {
          P.show();
        }
      }
      return;
    }
    const t = e.target,
      inF = isField(t);
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const f = altMap(e);
      if (f) {
        stop(e);
        kbOn();
        f();
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK') {
      stop(e);
      P.show();
      return;
    }
    if (e.ctrlKey || e.metaKey || $('.viewer')) {
      return;
    }
    if (!inF && e.code === 'Slash' && e.shiftKey) {
      stop(e);
      H.show();
      return;
    }
    // a word field with its capsule picker open handles its own keys (↑↓ Enter Esc), even inside the complex-search dropdown
    if (inF && $('.capsule-suggest-float')) {
      return;
    }
    const p = popup();
    if (p) {
      popKey(e, p);
      return;
    }
    if (inF || inForeign(t)) {
      return;
    }
    zoneKey(e);
  }
  function onKeyLate(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || P.open || H.open) {
      return;
    }
    const t = e.target;
    if (!isField(t) || $('.viewer') || popup()) {
      return;
    }
    const id = zoneOf(t);
    if (!id) {
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      kbOn();
      S.zone = id;
      t.blur();
      cycle(e.shiftKey ? -1 : 1);
    } else if (e.key === 'Escape') {
      kbOn();
      t.blur();
      setZone(id, { noFocus: true, flash: false });
    } else if (e.key === 'ArrowDown' && Z[id].search && t === Z[id].search(root(id))) {
      e.preventDefault();
      kbOn();
      t.blur();
      S.idx[id] = 0;
      S.key[id] = null;
      setZone(id);
    }
  }

  /* ---------- painting ---------- */
  let raf = 0,
    followUntil = 0,
    fraf = 0;
  const sched = () => {
    followUntil = performance.now() + 700;
    if (!raf) {
      raf = requestAnimationFrame(() => {
        raf = 0;
        paint();
        follow();
      });
    }
  };
  function follow() {
    if (fraf) {
      return;
    }
    const tick = () => {
      fraf = 0;
      if (S.kb && S.zone) {
        place(root(S.zone));
      }
      if (performance.now() < followUntil) {
        fraf = requestAnimationFrame(tick);
      }
    };
    fraf = requestAnimationFrame(tick);
  }
  let K = {};
  function paint() {
    if (!K.root) {
      return;
    }
    const s = st();
    if (s.activeChat !== S.lastChat) {
      S.lastChat = s.activeChat;
      S.idx.convo = null;
      S.key.convo = null;
    }
    if (S.zone && !root(S.zone)) {
      S.zone = null;
    }
    const p = popup();
    if (p !== S.pop) {
      const had = S.pop;
      S.pop = p;
      S.popIdx = p && S.kb && p.matches('.context-menu') ? 0 : -1;
      if (!p && had && S.kb && S.zone && Z[S.zone].real) {
        const l = items(S.zone),
          i = curIdx(S.zone, l);
        l[i] && !isField(l[i]) && focusEl(l[i]);
      }
    }
    const pc = p && S.popIdx >= 0 ? popItems(p)[S.popIdx] : null;
    const zl = S.zone ? items(S.zone) : [],
      zc = S.zone && S.kb ? zl[curIdx(S.zone, zl)] : null;
    $$('[data-keyboard-current]').forEach((el) => {
      if (el !== pc && el !== zc) {
        el.removeAttribute('data-keyboard-current');
      }
    });
    if (zc && zc.getAttribute('data-keyboard-current') !== '') {
      zc.setAttribute('data-keyboard-current', '');
    }
    if (pc) {
      pc.setAttribute('data-keyboard-current', 'pop');
    }
    const zr = S.zone ? root(S.zone) : null;
    $$('[data-keyboard-zone]').forEach((el) => {
      if (el !== zr) {
        el.removeAttribute('data-keyboard-zone');
      }
    });
    if (zr && zr.getAttribute('data-keyboard-zone') !== S.zone) {
      zr.setAttribute('data-keyboard-zone', S.zone);
    }
    place(zr);
    decorate();
  }
  function place(zr) {
    const on = S.kb && zr;
    K.bar.classList.toggle('on', !!on);
    if (!on) {
      K.lbl.classList.remove('on');
      return;
    }
    const r = zr.getBoundingClientRect();
    Object.assign(K.bar.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px' });
    Object.assign(K.lbl.style, { top: r.top + 8 + 'px', left: r.left + r.width / 2 + 'px' });
  }
  let flashT = 0;
  function flash() {
    if (!S.kb || !S.zone) {
      return;
    }
    K.lbl.textContent = Z[S.zone].label;
    K.lbl.classList.add('on');
    clearTimeout(flashT);
    flashT = setTimeout(() => K.lbl.classList.remove('on'), 900);
  }

  /* ---------- tooltips + Alt hints ---------- */
  const HINTS = [];
  SPEC.forEach((g) =>
    g.items.forEach((it) => {
      if (it.selector) {
        HINTS.push({ selector: it.selector, target: it.target || it.selector, key: it.keys[0], description: it.description });
      }
    }),
  );
  function decorate() {
    HINTS.forEach((h) =>
      $$(h.target).forEach((el) => {
        const cur = el.getAttribute('title');
        if (cur != null && el.dataset.keyboardTitle === cur) {
          return;
        }
        const base = cur == null ? h.description : cur;
        const nt = base.includes(h.key) ? base : base + ' (' + h.key + ')';
        el.setAttribute('title', nt);
        el.dataset.keyboardTitle = nt;
      }),
    );
  }
  let hintT = 0;
  function armHints() {
    clearTimeout(hintT);
    hintT = setTimeout(showHints, 350);
  }
  function hideHints() {
    clearTimeout(hintT);
    if (K.hints && K.hints.classList.contains('on')) {
      K.hints.classList.remove('on');
      K.hints.innerHTML = '';
    }
  }
  function showHints() {
    if (P.open || H.open) {
      return;
    }
    let h = '';
    HINTS.forEach((x) =>
      $$(x.selector)
        .filter(vis)
        .slice(0, x.selector.includes(',') ? 4 : 1)
        .forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > innerHeight || !r.width) {
            return;
          }
          const lab = x.key.replace('Alt+Shift+', '⇧').replace('Alt+', '');
          h += `<span class="keyboard-hint" style="top:${Math.max(2, r.top - 9)}px;left:${Math.max(2, r.left - 7)}px">${esc(lab)}</span>`;
        }),
    );
    h += `<div class="keyboard-legend"><b>Alt</b> + אות להפעלה <i></i> <span class="keyboard-key">Tab</span> מעבר בין אזורים <i></i> <span class="keyboard-key">Alt+P</span> פקודות <i></i> <span class="keyboard-key">Alt+/</span> כל הקיצורים</div>`;
    K.hints.innerHTML = h;
    K.hints.classList.add('on');
  }

  /* ---------- command palette ---------- */
  const CMDS = [
    ['פעולות', 'חיפוש גלובלי בכל ההודעות', 'Alt+G', focusGlobal, 'search'],
    ['פעולות', 'חיפוש מורכב — פתיחה / סגירה', 'Alt+X', altMap({ code: 'KeyX' })],
    ['פעולות', 'חיפושים שמורים', 'Alt+V', altMap({ code: 'KeyV' })],
    ['פעולות', 'בחירת אפליקציות', 'Alt+A', altMap({ code: 'KeyA' })],
    ['פעולות', 'טווח תאריכים', 'Alt+D', altMap({ code: 'KeyD' })],
    ['פעולות', 'קישור למצב הנוכחי', 'Alt+Shift+L', altMap({ code: 'KeyL', shiftKey: true })],
    ['תצוגה', 'הצגה / הסתרה של עמודת המשתמשים', 'Alt+U', synth('KeyU', 'u')],
    ['תצוגה', 'הצגה / הסתרה של עמודת הצ׳אטים', 'Alt+C', synth('KeyC', 'c')],
    ['תצוגה', 'פרטי הצ׳אט', 'Alt+O', altMap({ code: 'KeyO' })],
    ['תצוגה', 'כינויים / שמות מקוריים', 'Alt+I', synth('KeyI', 'i')],
    [
      'שיחה',
      'חיפוש בתוך הצ׳אט',
      'Ctrl+F',
      () => {
        S.zone = 'convo';
        zoneSearch();
      },
    ],
    ['שיחה', 'צ׳אט הבא', 'Alt+↓', () => navChat(1)],
    ['שיחה', 'צ׳אט קודם', 'Alt+↑', () => navChat(-1)],
    ['שיחה', 'סימון ההודעה הנוכחית', 'Alt+M', msgMark],
    ['שיחה', 'העתקת קישור להודעה', 'Alt+L', msgLink],
    ['שיחה', 'העתקת פרטי ההודעה', 'Alt+Shift+C', msgCopy],
    ['שיחה', 'תרגום', 'Alt+T', altMap({ code: 'KeyT' })],
    ['עמודים', 'עמוד ראשי', 'Alt+1', go('chats')],
    ['עמודים', 'הפרופיל שלי', 'Alt+2', go('profile')],
    ['עמודים', 'עמוד התורים', 'Alt+3', go('queues')],
    ['עזרה', 'כל קיצורי המקלדת', 'Alt+/', () => H.show()],
    ['עזרה', 'סיור מודרך במערכת', '', () => window.STTour && STTour.basics()],
    [
      'עזרה',
      'סיור ועזרה — נושאים ומה חדש',
      '',
      () => window.STTour && STTour.hub(document.querySelector('.tour-button-trigger')),
    ],
  ].map(([g, label, k, run]) => ({ g, label, k, run }));
  const P = { open: false, i: 0, list: [] };
  P.build = (q) => {
    const t = q.trim().toLowerCase(),
      s = st(),
      d = D(),
      out = [];
    const has = (x) =>
      !t ||
      String(x || '')
        .toLowerCase()
        .includes(t);
    CMDS.forEach((c) => has(c.label) && out.push(c));
    if (t) {
      d.subjects
        .filter((u) => has(u.name) || has(u.phone) || has(u.baseName))
        .slice(0, 5)
        .forEach((u) =>
          out.push({
            g: 'משתמשים',
            label: u.baseName || u.name,
            sub: u.phone,
            run: () =>
              ensureApp(() => {
                disp({ type: 'PICK_SUBJECT', id: u.id });
                after(() => root('chat') && setZone('chat'), 140);
              }),
          }),
        );
      d.chats
        .filter((c) => has(c.title))
        .sort((a, b) => b.participants.includes(s.subjectId) - a.participants.includes(s.subjectId))
        .slice(0, 6)
        .forEach((c) =>
          out.push({
            g: 'צ׳אטים',
            label: c.title,
            sub: ((d.subjectById[c.owner] || {}).name || '') + ' · ' + (c.app ? c.app.name : ''),
            run: () =>
              ensureApp(() => {
                disp({ type: 'OPEN_COMPLEX_SEARCH_CHAT', chatId: c.id });
                after(() => root('convo') && setZone('convo'), 160);
              }),
          }),
        );
      (s.savedSearches || [])
        .filter((x) => has(x.name))
        .slice(0, 4)
        .forEach((x) =>
          out.push({ g: 'חיפושים שמורים', label: x.name, run: () => disp({ type: 'LOAD_SEARCH', search: x }) }),
        );
      out.push({
        g: 'חיפוש',
        label: 'חיפוש “' + q.trim() + '” בכל ההודעות',
        k: 'Enter',
        run: () => ensureApp(() => disp({ type: 'RUN_TEXT', text: q.trim() })),
      });
    }
    return out;
  };
  P.render = () => {
    P.list = P.build(K.pin.value);
    P.i = Math.min(P.i, Math.max(0, P.list.length - 1));
    let h = '',
      g = '';
    P.list.forEach((c, i) => {
      if (c.g !== g) {
        g = c.g;
        h += `<div class="command-palette-group">${esc(g)}</div>`;
      }
      h += `<div class="command-palette-item${i === P.i ? ' on' : ''}" data-index="${i}"><span class="command-palette-label">${esc(c.label)}${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</span>${c.k ? `<span class="keyboard-key">${esc(c.k)}</span>` : ''}</div>`;
    });
    K.plist.innerHTML = h || '<div class="command-palette-empty">אין תוצאות</div>';
    const on = $('.command-palette-item.on', K.plist);
    on && ensureVisible(on);
  };
  P.paint = () => {
    $$('.command-palette-item', K.plist).forEach((el) => el.classList.toggle('on', +el.dataset.index === P.i));
    const on = $('.command-palette-item.on', K.plist);
    on && ensureVisible(on);
  };
  P.show = () => {
    H.close();
    P.open = true;
    P.prev = document.activeElement;
    K.pal.classList.add('on');
    document.documentElement.classList.add('keyboard-modal');
    K.pin.value = '';
    P.i = 0;
    P.render();
    K.pin.focus();
  };
  P.close = () => {
    P.open = false;
    K.pal.classList.remove('on');
    H.open || document.documentElement.classList.remove('keyboard-modal');
    if (P.prev && P.prev.isConnected && P.prev !== document.body) {
      P.prev.focus();
    } else {
      K.pin.blur();
    }
  };
  P.toggle = () => (P.open ? P.close() : P.show());
  P.run = (i) => {
    const c = P.list[i];
    P.close();
    if (c) {
      setTimeout(c.run, 0);
    }
  };
  P.key = (e) => {
    const k = e.key,
      n = P.list.length;
    if (k === 'Escape' || (e.altKey && e.code === 'KeyP') || ((e.ctrlKey || e.metaKey) && e.code === 'KeyK')) {
      stop(e);
      P.close();
      return;
    }
    if ((k === 'ArrowDown' || k === 'ArrowUp') && n) {
      stop(e);
      P.i = (P.i + (k === 'ArrowDown' ? 1 : -1) + n) % n;
      P.paint();
      return;
    }
    if (k === 'Enter') {
      stop(e);
      P.run(P.i);
      return;
    }
    if (k === 'Tab') {
      stop(e);
    }
  };

  /* ---------- help overlay ---------- */
  const H = { open: false };
  const kbdHTML = (k) =>
    k
      .split(/\+(?=.)/)
      .map((p) => `<span class="keyboard-key">${esc(p)}</span>`)
      .join('<i>+</i>');
  H.show = () => {
    P.open && P.close();
    K.help.querySelector('.keyboard-help-body').innerHTML = SPEC.map(
      (g) =>
        `<section><h4>${esc(g.group)}</h4>${g.items.map((it) => `<div class="keyboard-help-row"><span class="keyboard-help-description">${esc(it.description)}</span><span class="keyboard-help-keys">${it.keys.map(kbdHTML).join('<em>/</em>')}</span></div>`).join('')}</section>`,
    ).join('');
    H.open = true;
    K.help.classList.add('on');
    document.documentElement.classList.add('keyboard-modal');
  };
  H.close = () => {
    H.open = false;
    K.help.classList.remove('on');
    P.open || document.documentElement.classList.remove('keyboard-modal');
  };
  H.toggle = () => (H.open ? H.close() : H.show());

  /* ---------- boot ---------- */
  function init() {
    const r = document.createElement('div');
    r.id = 'kb-root';
    r.innerHTML = `<div class="keyboard-bar"></div><div class="keyboard-label"></div><div class="keyboard-hints"></div>
<div class="command-palette"><div class="command-palette-box" role="dialog" aria-label="לוח פקודות"><div class="command-palette-input"><input placeholder="הקלידו פקודה, משתמש, צ׳אט או טקסט לחיפוש…" /><span class="keyboard-key">Esc</span></div><div class="command-palette-list"></div>
<div class="command-palette-footer"><span><span class="keyboard-key">↑↓</span> בחירה</span><span><span class="keyboard-key">Enter</span> הפעלה</span><span><span class="keyboard-key">Alt+/</span> כל הקיצורים</span></div></div></div>
<div class="keyboard-help"><div class="keyboard-help-box" role="dialog" aria-label="קיצורי מקלדת"><div class="keyboard-help-header"><b>קיצורי מקלדת</b><span>כל הקיצורים עובדים גם במקלדת עברית</span><a href="Keyboard Shortcuts.html" target="_blank">מסמך מלא</a><button class="keyboard-help-close" title="סגור (Esc)">✕</button></div><div class="keyboard-help-body"></div></div></div>`;
    document.body.appendChild(r);
    K = {
      root: r,
      bar: $('.keyboard-bar', r),
      lbl: $('.keyboard-label', r),
      hints: $('.keyboard-hints', r),
      pal: $('.command-palette', r),
      pin: $('.command-palette input', r),
      plist: $('.command-palette-list', r),
      help: $('.keyboard-help', r),
    };
    K.pin.addEventListener('input', () => {
      P.i = 0;
      P.render();
    });
    K.plist.addEventListener('mousemove', (e) => {
      const it = e.target.closest('.command-palette-item');
      if (it && +it.dataset.index !== P.i) {
        P.i = +it.dataset.index;
        P.paint();
      }
    });
    K.plist.addEventListener('click', (e) => {
      const it = e.target.closest('.command-palette-item');
      if (it) {
        P.run(+it.dataset.index);
      }
    });
    K.pal.addEventListener('mousedown', (e) => {
      if (e.target === K.pal) {
        P.close();
      }
    });
    const lock = (e) => {
      const sc = e.target.closest && e.target.closest('.command-palette-list,.keyboard-help-body');
      if (!sc) {
        e.preventDefault();
        return;
      }
      const d = e.deltaY,
        isTop = sc.scrollTop <= 0,
        isBot = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1;
      if ((d < 0 && isTop) || (d > 0 && isBot)) {
        e.preventDefault();
      }
    };
    [K.pal, K.help].forEach((el) => {
      el.addEventListener('wheel', lock, { passive: false });
      el.addEventListener(
        'touchmove',
        (e) => {
          if (!(e.target.closest && e.target.closest('.command-palette-list,.keyboard-help-body'))) {
            e.preventDefault();
          }
        },
        { passive: false },
      );
    });
    K.help.addEventListener('mousedown', (e) => {
      if (e.target === K.help || e.target.closest('.keyboard-help-close')) {
        H.close();
      }
    });
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keydown', onKeyLate);
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Alt') {
        e.preventDefault();
        hideHints();
      }
    });
    window.addEventListener('blur', hideHints);
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.target.closest && e.target.closest('#kb-root')) {
          return;
        }
        if (S.kb) {
          S.kb = false;
          document.body.classList.remove('keyboard-on');
        }
        const z = zoneOf(e.target);
        if (z) {
          S.zone = z;
          const l = items(z),
            i = l.findIndex((el) => el.contains(e.target));
          if (i >= 0) {
            S.idx[z] = i;
            S.key[z] = keyOf(l[i]);
          }
        }
        sched();
      },
      true,
    );
    window.addEventListener('resize', sched);
    document.addEventListener('transitionrun', sched, true);
    document.addEventListener('transitionend', sched, true);
    window.addEventListener('scroll', sched, true);
    new MutationObserver((recs) => {
      if (recs.some((r) => !r.target.closest || !r.target.closest('#kb-root'))) {
        sched();
      }
    }).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style'],
    });
    sched();
  }
  window.STKbd = { show: () => H.show(), palette: () => P.show() };

  init();
}
