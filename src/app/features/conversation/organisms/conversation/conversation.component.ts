import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { D } from '@core/data/corpus.db';
import { Nick, nkOn } from '@core/domain/nickname.util';
import { nameTr } from '@core/domain/name-translate.util';
import { hitTerms } from '@core/domain/query.engine';
import { stAttachContent, stAttachTranscript } from '@core/domain/file-content.util';
import { buildHistory, loadedAtt, makeOlderDay } from '@core/domain/history.util';
import { CX_API } from '@core/api/cx.api';
import { CxMatches } from '@core/api/cx-staged.state';
import { AppStore } from '@core/state/app.store';
import { skelOwner } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { SkelNoteComponent } from '@shared/atoms/skeleton/skel-note.component';
import { countMatches } from '@shared/atoms/highlight/highlight.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { SkelMessagesComponent } from '@shared/molecules/skeletons/skel-messages.component';
import { DeepLinkComponent } from '@features/conversation/molecules/deep-link/deep-link.component';
import { SsNavPillComponent } from '@features/smart-summary/organisms/smart-summary/ss-pill.component';
import { MessageComponent } from './message.component';
import { Chat } from '@core/types/corpus.types';
import { HIST_BATCH } from '@core/consts/history.consts';
import { SK_MS } from '@core/consts/skeleton-clock.consts';
import { Block } from '@features/conversation/types/conversation.types';

/** scroll a child to the centre of its scroller WITHOUT scrollIntoView */
export function scrollToEl(
  scroller: HTMLElement | null | undefined,
  el: HTMLElement | null | undefined,
  { center = true, flash = false } = {},
): void {
  if (!scroller || !el) {
    return;
  }
  const sRect = scroller.getBoundingClientRect(),
    eRect = el.getBoundingClientRect();
  const target = scroller.scrollTop + (eRect.top - sRect.top) - (center ? sRect.height / 2 - eRect.height / 2 : 80);
  scroller.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  if (flash) {
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }
}

/** Organism · conversation pane: header, in-chat search, translation, lazy history, complex-search / smart-summary navigators, deep link */
@Component({
  selector: 'app-conversation',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    SkelNoteComponent,
    PersonNameComponent,
    SkelMessagesComponent,
    DeepLinkComponent,
    SsNavPillComponent,
    MessageComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './conversation.component.scss',
  templateUrl: './conversation.component.html',
})
export class ConversationComponent implements OnDestroy {
  public readonly store = inject(AppStore);
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly msgContext = output<{ e: MouseEvent; m: any }>();
  public readonly $scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private _$transRef = viewChild<ElementRef<HTMLElement>>('transRef');
  public readonly msgEls: Record<string, HTMLElement> = {};
  public readonly D = D;
  public readonly HIST_BATCH = HIST_BATCH;

  public readonly $s = computed(() => this.store.$st());
  public readonly $transOpen = signal(false);
  public readonly $olderDays = signal(0);
  public readonly $remaining = signal({ up: 47, down: 12 });
  public readonly $loading = computed(() => skelOwner('conv', this.$chat().id, SK_MS.conv));

  /* ---- upward infinite scroll over the current date range ---- */
  public readonly $histPool = computed(() => {
    const c = this.$chat();
    return untracked(() => buildHistory(c, 380));
  });
  public readonly $histLoaded = signal(HIST_BATCH);
  public readonly $histBusy = signal(false);
  public readonly $jumping = signal<false | true | 'top'>(false);
  private _isBusy = false;
  private _landUntil = 0;
  public readonly $histLeft = computed(() => this.$histPool().length - this.$histLoaded());
  public readonly $showFab = signal(false);

  public readonly $search = computed(() => (this.$s().chatSearchOpen ? this.$s().chatSearch.trim() : ''));
  private _stCnt = (m: any, q: string) => {
    if (!q) {
      return 0;
    }
    if (!m.fc) {
      stAttachContent(m);
    }
    if (!m.vt) {
      stAttachTranscript(m, this.$chat());
    }
    return (
      countMatches(m.text, q) +
      countMatches(m.vtText, q) +
      countMatches(m.fc && m.fc.text, q) +
      countMatches(m.stkText, q)
    );
  };
  public readonly $model = computed(() => {
    const chat = this.$chat(),
      search = this.$search(),
      older = this.$olderDays(),
      pool = this.$histPool(),
      loaded = this.$histLoaded();
    const blocks: Block[] = [],
      matches: { msgId: string; unloaded?: boolean }[] = [];
    const acc = { base: 0 };
    const push = (m: any) => {
      const cnt = this._stCnt(m, search);
      const item = { m, base: acc.base };
      acc.base += cnt;
      matches.push(...Array.from({ length: cnt }, () => ({ msgId: m.id })));
      return item;
    };
    /* older days count down: older, older-1 … 1 */
    Array.from({ length: older }, (_, k) => older - k).forEach((i) => {
      const od = makeOlderDay(chat, i);
      blocks.push({ date: od.date, msgs: od.msgs.map(push) });
    });
    // unloaded history in range: count its matches (totals cover the whole range) but don't render it
    pool.slice(0, pool.length - loaded).forEach(({ m }) => {
      const cnt = this._stCnt(m, search);
      acc.base += cnt;
      matches.push(...Array.from({ length: cnt }, () => ({ msgId: m.id, unloaded: true })));
    });
    pool.slice(pool.length - loaded).forEach(({ m, day }) => {
      const last = blocks[blocks.length - 1];
      if (last && last.date === day) {
        last.msgs.push(push(m));
      } else {
        blocks.push({ date: day, msgs: [push(m)] });
      }
    });
    chat.days.forEach((d) => blocks.push({ date: d.date, msgs: d.msgs.map(push) }));
    return { blocks, matches };
  });
  public readonly $totalMatches = computed(() => this.$model().matches.length);
  public readonly $curMatch = signal(0);
  private _navKey = '';

  /* ---- per-message translation: what's on screen, then more as you scroll ---- */
  private _trDone = new Set<string>();
  private _trPend = new Set<string>();
  public readonly $trTick = signal(0);
  private _trIv: any = 0;
  private _$msgById = computed(() => {
    const map: Record<string, any> = {};
    this.$model().blocks.forEach((b) =>
      b.msgs.forEach(({ m }) => {
        map[m.id] = m;
      }),
    );
    return map;
  });
  public trState(id: string): 'idle' | 'loading' | 'done' {
    this.$trTick();
    return this._trDone.has(id) ? 'done' : this._trPend.has(id) ? 'loading' : 'idle';
  }

  /* ---- complex-search matches inside this chat ---- */
  public readonly cxM = new CxMatches(inject(CX_API));
  public readonly $cxRows = computed(() => this.cxM.$s().rows);
  public readonly $cxTerms = computed(() => (!this.$search() && this.$s().cxRan ? this.$s().cxRan!.terms : []));
  public readonly $cxi = signal(0);
  public readonly $pillOff = signal(false);
  public readonly $ssNav = computed(() => {
    const n = this.$s().ssNav;
    return n && n.chatId === this.$chat().id ? n : null;
  });
  public readonly $ssIds = computed(() => new Set(this.$ssNav() ? this.$ssNav()!.items.map((x) => x.id) : []));
  public readonly $cxShow = computed(
    () => this.$cxRows().length > 0 && !this.$pillOff() && !this.$search() && !this.$ssNav(),
  );
  public readonly $cxHit = computed(() =>
    this.$cxShow() ? hitTerms(this.$cxRows()[this.$cxi()] || this.$cxRows()[0], this.$s().cxRan!.terms) : [],
  );
  private _ssDone: any = null;

  /* ---- header ---- */
  public readonly $onlineNames = computed(() =>
    this.$chat()
      .online.map((id) => (D.P[id] as any)?.name.split(' ')[0])
      .filter(Boolean),
  );
  public readonly $subText = computed(() => {
    const c = this.$chat(),
      on = this.$onlineNames();
    return c.type === 'group'
      ? `${c.participants.length} משתתפים${on.length ? ` · ${on.length} מחוברים כעת` : ''}`
      : c.online.length
        ? 'מחובר/ת כעת'
        : c.app.name;
  });
  public readonly $peer = computed(() => Nick.dmPeer(this.$chat()));
  public peerText(): string {
    Nick.version();
    const pe = this.$peer()!;
    return (nkOn(pe) && Nick.show ? (D.P[pe] as any).baseName : null) || this.$chat().title;
  }

  constructor() {
    // chat switch: reset the loaded window + translation, land at the bottom
    effect(() => {
      this.$chat().id;
      untracked(() => {
        this.$histLoaded.set(HIST_BATCH);
        this._isBusy = false;
        this.$histBusy.set(false);
        this.$olderDays.set(0);
        this._resetTrans();
        requestAnimationFrame(() => {
          const s = this.$scroller()?.nativeElement;
          if (s && !this.$s().pendingScroll) {
            s.scrollTop = s.scrollHeight;
          }
        });
      });
    });
    effect(() => {
      this.$s().transId;
      untracked(() => this._resetTrans());
    });
    // attachments of what's rendered (details-pane gallery / viewer)
    effect(() => {
      const att: any[] = [];
      this.$model().blocks.forEach((b) =>
        b.msgs.forEach(({ m }) => {
          if (m.attach) {
            att.push({ id: m.id + '-f', msgId: m.id, ...m.attach, sender: m.sender, time: m.t, day: b.date });
          }
        }),
      );
      loadedAtt.set({ chatId: this.$chat().id, items: att });
    });
    effect(() => {
      this.$search();
      this.$chat().id;
      untracked(() => this.$curMatch.set(Math.max(0, this.$model().matches.length - 1)));
    });
    // navigate in-chat search matches
    effect(() => {
      const cur = this.$curMatch(),
        search = this.$search(),
        total = this.$totalMatches();
      if (!search || !total) {
        return;
      }
      const key = this.$chat().id + '\u0000' + search,
        isFresh = this._navKey !== key;
      this._navKey = key;
      if (isFresh) {
        return;
      } // query just changed — wait for the curMatch reset
      untracked(() =>
        requestAnimationFrame(() => {
          const sc = this.$scroller()?.nativeElement,
            el = sc?.querySelector(`[data-hlidx="${cur}"]`);
          if (el) {
            scrollToEl(sc, el.closest('.msg-row') as HTMLElement, { center: true });
          } else if (this.$model().matches[cur]) {
            this.store.dispatch({ type: 'SET', pendingScroll: this.$model().matches[cur].msgId });
          }
        }),
      );
    });
    // scroll to a message on demand (deep link / result click)
    const pend: { t: any[] } = { t: [] };
    effect(() => {
      const id = this.$s().pendingScroll,
        isLoading = this.$loading();
      this.$chat().id;
      pend.t.forEach(clearTimeout);
      pend.t = [];
      if (!id || isLoading) {
        return;
      }
      const timers = pend.t;
      untracked(() => timers.push(setTimeout(() => this._landOn(id, timers), 60)));
    });
    // once the skeleton clears, land at the bottom of the real messages
    effect(() => {
      if (this.$loading()) {
        return;
      }
      untracked(() =>
        requestAnimationFrame(() => {
          const s = this.$scroller()?.nativeElement;
          if (s && !this.$s().pendingScroll) {
            s.scrollTop = s.scrollHeight;
          }
        }),
      );
    });
    // translation scanning while on
    effect(() => {
      const isOn = this.$s().transOn;
      this.$chat().id;
      clearInterval(this._trIv);
      if (!isOn) {
        return;
      }
      untracked(() => {
        this._scanVisible();
        this._trIv = setInterval(() => this._scanVisible(), 300);
      });
    });
    // complex-search matches for this chat
    effect(() => {
      const s = this.$s();
      this.cxM.bind(s.cxRan, s.cxFilters, s.cxModes, this.$chat().id);
    });
    effect(() => {
      this.cxM.$s().key;
      untracked(() => {
        const k = this.$cxRows().findIndex((r) => r.msg.id === this.$s().markedMsg);
        this.$cxi.set(k < 0 ? 0 : k);
        this.$pillOff.set(false);
      });
    });
    // smart-summary navigator: centre the current source message
    effect(() => {
      const nav = this.$ssNav(),
        isLoading = this.$loading(),
        pend = this.$s().pendingScroll;
      if (!nav || isLoading || pend) {
        return;
      }
      untracked(() =>
        requestAnimationFrame(() => {
          const id = nav.items[nav.i].id,
            el = this.msgEls[id];
          if (this._ssDone === nav.tick) {
            return;
          }
          this._ssDone = nav.tick;
          if (el) {
            const s = this.$scroller()!.nativeElement,
              sr = s.getBoundingClientRect(),
              er = el.getBoundingClientRect();
            if (Math.abs(er.top + er.height / 2 - (sr.top + sr.height / 2)) < 40) {
              return;
            }
            this._landUntil = 0;
            scrollToEl(s, el, { center: true, flash: true });
          } else {
            this.store.dispatch({ type: 'SET', pendingScroll: id });
          }
        }),
      );
    });
  }

  private _landOn(id: string, timers: any[]): void {
    const land = (el: HTMLElement) => {
      this._landUntil = Date.now() + 1200;
      const lid = this._landUntil;
      const center = () => {
        const s = this.$scroller()?.nativeElement,
          e = this.msgEls[id] || el;
        if (!s || !e || !e.isConnected) {
          return;
        }
        const sr = s.getBoundingClientRect(),
          er = e.getBoundingClientRect();
        s.scrollTop = Math.max(0, s.scrollTop + (er.top - sr.top) - (sr.height / 2 - er.height / 2));
      };
      center();
      [80, 250, 600, 1000].forEach((ms) =>
        setTimeout(() => {
          if (this._landUntil === lid && Date.now() < lid + 50) {
            center();
          }
        }, ms),
      );
      setTimeout(() => {
        const e = this.msgEls[id] || el;
        if (e) {
          e.classList.remove('flash');
          void e.offsetWidth;
          e.classList.add('flash');
        }
      }, 120);
    };
    const el = this.msgEls[id];
    if (el && el.isConnected) {
      land(el);
      this.store.dispatch({ type: 'SET', pendingScroll: null });
      return;
    }
    // not in the loaded window — pull in the history around it, then land on it
    const pool = this.$histPool(),
      idx = pool.findIndex((x) => x.m.id === id);
    if (idx < 0) {
      this.store.dispatch({ type: 'SET', pendingScroll: null });
      return;
    }
    const need = Math.min(pool.length, pool.length - idx + Math.floor(HIST_BATCH / 2));
    this._isBusy = true;
    this.$jumping.set(true);
    timers.push(
      setTimeout(() => {
        this.$histLoaded.set(Math.max(this.$histLoaded(), need));
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const el2 = this.msgEls[id];
            if (el2) {
              land(el2);
            }
            this._isBusy = false;
            this.$jumping.set(false);
            this.store.dispatch({ type: 'SET', pendingScroll: null });
          }),
        );
      }, 450),
    );
  }

  public loadOlder(batch?: number): void {
    const pool = this.$histPool();
    if (this._isBusy || Date.now() < this._landUntil || this.$histLoaded() >= pool.length) {
      return;
    }
    this._isBusy = true;
    this.$histBusy.set(true);
    setTimeout(() => {
      const s = this.$scroller()?.nativeElement,
        prevH = s ? s.scrollHeight : 0,
        prevT = s ? s.scrollTop : 0;
      this.$histLoaded.set(Math.min(pool.length, this.$histLoaded() + (batch || HIST_BATCH)));
      requestAnimationFrame(() => {
        const s2 = this.$scroller()?.nativeElement;
        if (s2) {
          s2.scrollTop = prevT + (s2.scrollHeight - prevH);
        } // keep the reading position
        this._isBusy = false;
        this.$histBusy.set(false);
      });
    }, 420);
  }
  public jumpToRangeTop(): void {
    const s0 = this.$scroller()?.nativeElement,
      pool = this.$histPool();
    if (this.$histLoaded() < pool.length) {
      this._isBusy = true;
      this.$jumping.set('top');
      setTimeout(() => {
        this.$histLoaded.set(pool.length);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const s = this.$scroller()?.nativeElement;
            if (s) {
              s.scrollTop = 0;
            }
            this._isBusy = false;
            this.$jumping.set(false);
          }),
        );
      }, 180);
    } else if (s0) {
      if (s0.scrollTop > s0.clientHeight * 3) {
        s0.scrollTop = s0.clientHeight;
      }
      s0.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
  public extendBack(): void {
    const s = this.$scroller()?.nativeElement,
      anchor = s ? { h: s.scrollHeight, t: s.scrollTop } : null;
    this.$olderDays.update((o) => o + 1);
    this.$remaining.update((r) => ({ ...r, up: Math.max(0, r.up - 18) }));
    this.store.dispatch({ type: 'TOAST', text: 'הטווח הורחב בחודש אחורה · נטענו הודעות קודמות' });
    requestAnimationFrame(() => {
      const s2 = this.$scroller()?.nativeElement;
      if (s2 && anchor) {
        s2.scrollTop = anchor.t + (s2.scrollHeight - anchor.h);
      }
    });
  }
  public extendFwd(): void {
    this.store.dispatch({ type: 'TOAST', text: 'הטווח הורחב בחודש קדימה · נטענו הודעות נוספות' });
    this.$remaining.update((r) => ({ ...r, down: Math.max(0, r.down - 12) }));
  }

  private _resetTrans(): void {
    this._trDone = new Set();
    this._trPend = new Set();
    this.$trTick.update((x) => x + 1);
  }
  private _requestTrans(ids: string[]): void {
    const map = this._$msgById();
    const want = ids.filter((id) => {
      const m = map[id];
      if (!m || !(m.text || m.vt || m.loc || m.poll || (m.attach && nameTr(m.attach.name)))) {
        return false;
      }
      return !this._trDone.has(id) && !this._trPend.has(id);
    });
    if (!want.length) {
      return;
    }
    want.forEach((id) => this._trPend.add(id));
    this.$trTick.update((x) => x + 1);
    const done = this._trDone,
      pend = this._trPend;
    setTimeout(
      () => {
        want.forEach((id) => {
          pend.delete(id);
          done.add(id);
        });
        this.$trTick.update((x) => x + 1);
      },
      560 + Math.round(Math.random() * 320),
    );
  }
  private _scanVisible(): void {
    const s = this.$scroller()?.nativeElement;
    if (!s) {
      return;
    }
    const r = s.getBoundingClientRect(),
      ids: string[] = [];
    Object.entries(this.msgEls).forEach(([id, el]) => {
      if (!el || !el.isConnected) {
        return;
      }
      const b = el.getBoundingClientRect();
      if (r.height < 40 || (b.bottom > r.top - 80 && b.top < r.bottom + 80)) {
        ids.push(id);
      }
    });
    this._requestTrans(ids);
  }
  public pickTrans(tid: string | null): void {
    this.$transOpen.set(false);
    if (!tid) {
      this.store.dispatch({ type: 'SET', transOn: false, transId: null });
      return;
    }
    this._resetTrans();
    this.store.dispatch({ type: 'SET', transOn: true, transId: tid });
  }
  @HostListener('window:mousedown', ['$event']) public down(e: MouseEvent): void {
    const t = this._$transRef()?.nativeElement;
    if (t && !t.contains(e.target as Node)) {
      this.$transOpen.set(false);
    }
  }

  public onScroll(): void {
    const s = this.$scroller()?.nativeElement;
    if (!s) {
      return;
    }
    const center = s.getBoundingClientRect().top + s.clientHeight / 2;
    const { id: best } = Object.entries(this.msgEls).reduce<{ id: string | null; d: number }>(
      (acc, [id, el]) => {
        if (!el || !el.isConnected) {
          return acc;
        }
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - center);
        return d < acc.d ? { id, d } : acc;
      },
      { id: null, d: Infinity },
    );
    if (best && best !== this.$s().deepLinkMsg) {
      this.store.dispatch({ type: 'SET', deepLinkMsg: best });
    }
    this.$showFab.set(s.scrollTop > 240);
    if (s.scrollTop < Math.max(900, s.clientHeight * 1.5) && !this.$loading()) {
      this.loadOlder();
    }
    if (this.$s().transOn) {
      this._scanVisible();
    }
  }
  public stopLand(): void {
    this._landUntil = 0;
  }

  public searchKey(e: KeyboardEvent): void {
    const n = this.$totalMatches();
    if (e.key === 'Enter') {
      this.$curMatch.update((c) => (n ? (e.shiftKey ? (c - 1 + n) % n : (c + 1) % n) : 0));
    }
    if (e.key === 'Escape') {
      this.store.dispatch({ type: 'TOGGLE_CHAT_SEARCH' });
    }
  }
  public stepMatch(d: number): void {
    const n = this.$totalMatches();
    if (n) {
      this.$curMatch.update((c) => (c + d + n) % n);
    }
  }
  public cxGo(d: number): void {
    const rows = this.$cxRows();
    if (!rows.length) {
      return;
    }
    this.$cxi.update((i) => (i + d + rows.length) % rows.length);
    if (this.$pillOff() || this.$search()) {
      return;
    }
    const r = rows[this.$cxi()];
    if (!r) {
      return;
    }
    const el = this.msgEls[r.msg.id];
    if (el) {
      scrollToEl(this.$scroller()?.nativeElement, el, { center: true, flash: true });
    } else {
      this.store.dispatch({ type: 'SET', pendingScroll: r.msg.id });
    }
  }
  public jumpTo(id: string): void {
    const el = this.msgEls[id];
    if (el) {
      scrollToEl(this.$scroller()?.nativeElement, el, { center: true, flash: true });
    }
  }
  public ssMark(id: string): string | null {
    const n = this.$ssNav();
    return n ? (n.items[n.i].id === id ? 'cur' : this.$ssIds().has(id) ? 'ref' : null) : null;
  }
  public openAtt(m: any, att: any): void {
    this.store.dispatch({
      type: 'OPEN_VIEWER',
      chatId: this.$chat().id,
      fileId: m.id + '-f',
      att: { ...att, msgId: m.id, sender: m.sender, time: m.t },
    });
  }
  public termIdx(w: string): number {
    return this.$s().cxRan!.terms.indexOf(w) % 6;
  }
  public ngOnDestroy(): void {
    clearInterval(this._trIv);
    this.cxM.destroy();
  }
}
