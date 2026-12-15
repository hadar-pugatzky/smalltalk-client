import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { D } from '@core/data/corpus.db';
import { Nick } from '@core/domain/nickname.util';
import { stateLabel } from '@core/domain/file-kinds.util';
import { emptyFilters, emptyModes } from '@core/domain/facets.util';
import { readQueryHash, runQuery } from '@core/domain/query.engine';
import { ContextMenuService } from '@core/services/context-menu.service';
import { LegacyBridge } from '@core/services/legacy-bridge.service';
import { AppStore, copyMsgDetails } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ContextMenuComponent } from '@features/layout/molecules/context-menu/context-menu.component';
import { NickEditorComponent } from '@features/layout/molecules/nick-editor/nick-editor.component';
import { ToastsComponent } from '@features/layout/molecules/toasts/toasts.component';
import { NavDrawerComponent } from '@features/layout/organisms/nav-drawer/nav-drawer.component';
import { TopBarComponent } from '@features/layout/organisms/top-bar/top-bar.component';
import { SubjectListComponent } from '@features/chats/organisms/subject-list/subject-list.component';
import { ChatListComponent } from '@features/chats/organisms/chat-list/chat-list.component';
import { ConversationComponent } from '@features/conversation/organisms/conversation/conversation.component';
import { DetailsPaneComponent } from '@features/details/organisms/details-pane/details-pane.component';
import { FileViewerComponent } from '@features/details/organisms/file-viewer/file-viewer.component';
import { ComplexSearchComponent } from '@features/complex-search/organisms/complex-search/complex-search.component';
import { FacetSidebarComponent } from '@features/complex-search/organisms/facets/facet-sidebar.component';
import { PaneDividerComponent } from '@features/complex-search/organisms/facets/pane-divider.component';
import { PaneRailComponent } from '@features/complex-search/organisms/facets/pane-rail.component';
import { DetailsSlotComponent } from '@features/layout/organisms/details-slot/details-slot.component';
import { ProfilePageComponent } from '@core/routes/profile/profile-page.component';
import { QueuesPageComponent } from '@core/routes/queues/queues-page.component';
import { MenuItem } from '@core/types/ui.types';

/** Template · application shell (nav drawer · top bar · panes · conversation · overlays) */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    IconComponent,
    ContextMenuComponent,
    NickEditorComponent,
    ToastsComponent,
    NavDrawerComponent,
    TopBarComponent,
    SubjectListComponent,
    ChatListComponent,
    ConversationComponent,
    DetailsPaneComponent,
    FileViewerComponent,
    ComplexSearchComponent,
    FacetSidebarComponent,
    PaneDividerComponent,
    PaneRailComponent,
    DetailsSlotComponent,
    ProfilePageComponent,
    QueuesPageComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  // Holds the app-wide rules no single component owns: keyboard/tour engine classes, page-level
  // states, cross-component selectors, keyframes and rules whose order matters across components.
  encapsulation: ViewEncapsulation.None,
  styleUrl: './app.component.scss',
  templateUrl: './app.component.html',
})
export class AppComponent implements OnInit, AfterViewInit, OnDestroy {
  public readonly store = inject(AppStore);
  public readonly ctx = inject(ContextMenuService);
  private _bridge = inject(LegacyBridge);
  private _$mainEl = viewChild<ElementRef<HTMLElement>>('main');
  public readonly $nkEdit = signal<{ id: string; rect: DOMRect; t: number } | null>(null);
  public readonly $mainW = signal(0);
  private _ro: ResizeObserver | null = null;
  private _lastW: Record<string, number> = {};
  private _$nkV = signal(0);
  private _unsubNick: (() => void) | null = null;

  public readonly $onProfile = computed(() => {
    const p = this.store.$st().page;
    return p === 'profile' || p === 'alerts';
  });
  /** pane widths; on narrow screens users+chats share at most 52% of the main area */
  public readonly $lay = computed(() => {
    const pw = this.store.$pw(),
      isCxOn = this.store.$cxOn(),
      isUo = this.store.$usrOpen(),
      isCo = this.store.$chatOpen(),
      isRo = this.store.$resOpen(),
      isFo = this.store.$filOpen(),
      mainW = this.$mainW();
    const resW = isRo ? pw.res : 42,
      filW = isFo ? pw.fil : 42;
    const cap = !isCxOn && mainW && window.innerWidth <= 1240 ? Math.round(mainW * 0.52) : Infinity;
    const avail = cap - (isUo ? 14 : 42) - (isCo ? 14 : 42),
      want = (isUo ? pw.usr : 0) + (isCo ? pw.chat : 0);
    const fit = want > 0 && avail < want ? Math.max(0, avail) / want : 1;
    const usrW = isUo ? Math.round(pw.usr * fit) : 42,
      chatW = isCo ? Math.round(pw.chat * fit) : 42;
    const L = this._lastW;
    if (isUo) {
      L['usr'] = usrW;
    }
    if (isCo) {
      L['chat'] = chatW;
    }
    if (isRo) {
      L['res'] = resW;
    }
    if (isFo) {
      L['fil'] = filW;
    }
    const zoneW = isCxOn
      ? resW + filW + (isRo ? 14 : 0) + (isFo ? 14 : 0)
      : usrW + (isUo ? 14 : 0) + chatW + (isCo ? 14 : 0);
    // narrow screen, users pane open and a chat open: the users zone takes the free room
    const isUsrFill = !isCxOn && isUo && !!this.store.$activeChat() && window.innerWidth <= 1240;
    return { resW, filW, usrW, chatW, zoneW, isUsrFill };
  });
  public paneMin(open: boolean, k: string, w: number): number {
    return open ? w : this._lastW[k] || (this.store.$pw() as any)[k];
  }

  public ngOnInit(): void {
    this._bridge.setPanes({ usr: (v) => this.store.$usrOpen.set(v), chat: (v) => this.store.$chatOpen.set(v) });
    (window as any).STCollapsePanes = () => this.store.collapsePanes();
    this._unsubNick = Nick.subscribe(() => this._$nkV.update((v) => v + 1)) as any;
    this._runHashQuery();
  }
  public ngAfterViewInit(): void {
    this._ro = new ResizeObserver(() => {
      const el = this._$mainEl()?.nativeElement;
      if (el) {
        this.$mainW.set(Math.round(el.getBoundingClientRect().width));
      }
    });
    const watch = () => {
      const el = this._$mainEl()?.nativeElement;
      this._ro?.disconnect();
      if (el) {
        this._ro?.observe(el);
      }
    };
    watch();
    setInterval(watch, 1500);
    this._bridge.start();
  }
  public ngOnDestroy(): void {
    this._ro?.disconnect();
    this._unsubNick?.();
  }

  /** a shared query link (#q=…) runs on load */
  private _runHashQuery(): void {
    const q: any = readQueryHash();
    if (!q) {
      return;
    }
    const ran = runQuery(q),
      ui = q._ui || {};
    this.store.$st.update((s) => ({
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
    this.store.push('החיפוש מהקישור הורץ · ' + ran.results.length + ' הודעות תואמות', 'link');
  }

  /* ----- global keys ----- */
  @HostListener('window:keydown', ['$event'])
  public onKey(e: KeyboardEvent): void {
    const s = this.store.$st();
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyI' && Nick.inGroup) {
      e.preventDefault();
      Nick.setShow(!Nick.show);
      this.store.push(Nick.show ? 'הכינויים מוצגים' : 'מוצגים שמות מקוריים');
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code === 'KeyU' || e.code === 'KeyC')) {
      e.preventDefault();
      (e.code === 'KeyU' ? this.store.$usrOpen : this.store.$chatOpen).update((v) => !v);
      return;
    }
    if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      if (e.code === 'KeyR') {
        e.preventDefault();
        this.store.$resOpen.update((v) => !v);
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        const isV = this.store.$filOpen();
        if (!isV) {
          this.store.$resOpen.set(false);
        } else {
          this.store.revertDraft();
        }
        this.store.$filOpen.set(!isV);
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyF') {
      if (document.querySelector('.viewer')) {
        return;
      }
      e.preventDefault();
      if ((s.page === 'chats' || !s.page) && s.activeChat) {
        if (!s.chatSearchOpen) {
          this.store.set({ chatSearchOpen: true });
        }
        requestAnimationFrame(() => {
          const i = document.querySelector<HTMLInputElement>('.chat-srch input');
          if (i) {
            i.focus();
            i.select();
          }
        });
      } else {
        const i = document.querySelector<HTMLInputElement>('.gsearch input');
        if (i) {
          i.focus();
          i.select();
        }
      }
    }
  }

  /* ----- name menu (person names everywhere) ----- */
  @HostListener('window:st-namemenu', ['$event'])
  public onNameMenu(e: CustomEvent): void {
    const N = Nick,
      { id, x, y, rect, extra } = e.detail,
      r = N.rec(id),
      p: any = D.P[id] || D.subjectById[id];
    const clip = (t: string, msg: string) => {
      navigator.clipboard?.writeText(t);
      this.store.push(msg);
    };
    const items: MenuItem[] = [
      {
        icon: 'tag',
        label: r ? 'ערוך כינוי…' : 'תן כינוי…',
        onClick: () => this.$nkEdit.set({ id, rect, t: Date.now() }),
      },
    ];
    if (r) {
      items.push({
        icon: 'trash',
        label: 'הסר כינוי',
        danger: true,
        onClick: () => {
          const prev = N.remove(id);
          this.store.push('הכינוי הוסר', 'check', { label: 'בטל', onClick: () => N.restore(id, prev) });
        },
      });
    }
    if (extra && extra.length) {
      items.push({ sep: true }, ...extra);
    }
    items.push({ sep: true });
    if (r) {
      items.push({ icon: 'copy', label: 'העתק כינוי', onClick: () => clip(r.nickname, 'הכינוי הועתק') });
    }
    items.push({ icon: 'copy', label: r ? 'העתק שם מקורי' : 'העתק שם', onClick: () => clip(N.orig(id), 'השם הועתק') });
    if (p && p.phone) {
      items.push({ icon: 'phone', label: 'העתק מספר', onClick: () => clip(p.phone, 'המספר הועתק') });
    }
    this.ctx.open({
      x,
      y,
      items,
      head: r ? r.nickname + ' · מקור: ' + N.orig(id) : N.orig(id) + (p && p.phone ? ' · ' + p.phone : ''),
    });
  }
  @HostListener('window:st-nickedit', ['$event'])
  public onNickEdit(e: CustomEvent): void {
    this.$nkEdit.set({ ...e.detail, t: e.detail.t || Date.now() });
  }

  /* ----- context menus ----- */
  public openMsgMenu(e: MouseEvent, m: any): void {
    e.preventDefault();
    e.stopPropagation();
    const s = this.store.$st(),
      chat = this.store.$activeChat()!,
      att = m.attach;
    const items: MenuItem[] = [
      {
        icon: 'pin',
        label: s.markedMsg === m.id ? 'בטל סימון' : 'סמן הודעה',
        shortcut: 'Alt+M',
        onClick: () => this.store.dispatch({ type: 'MARK_MSG', msgId: m.id }),
      },
      {
        icon: 'copy',
        label: 'העתק פרטי הודעה',
        shortcut: 'Alt+⇧C',
        onClick: () => {
          copyMsgDetails(m, chat);
          this.store.push('פרטי ההודעה הועתקו');
        },
      },
    ];
    if (att) {
      items.push({ sep: true });
      if (att.state === 'present') {
        items.push({ icon: 'download', label: 'הורד קובץ', onClick: () => this.store.push('מוריד את ' + att.name) });
      } else if (att.state === 'requestable') {
        items.push({
          icon: 'request',
          label: 'בקש קובץ',
          onClick: () => this.store.dispatch({ type: 'REQUEST_FILE', name: att.name }),
        });
      } else {
        items.push({ icon: 'close', label: 'הקובץ אינו זמין', disabled: true });
      }
    }
    items.push({ sep: true });
    items.push({
      icon: 'link',
      label: 'העתק קישור להודעה',
      shortcut: 'Alt+L',
      onClick: () => {
        navigator.clipboard?.writeText(`smalltalk://${chat.app.id}/${chat.id}/${m.id}`);
        this.store.push('הקישור הועתק');
      },
    });
    this.ctx.open({ x: e.clientX, y: e.clientY, items });
  }
  public openFileMenu(e: MouseEvent, g: any): void {
    e.preventDefault();
    e.stopPropagation();
    const chat = this.store.$activeChat()!;
    const items: MenuItem[] = [
      {
        icon: 'goto',
        label: 'מעבר להודעה בצ׳אט',
        onClick: () => this.store.dispatch({ type: 'SCROLL_TO_MSG', chatId: chat.id, msgId: g.msgId }),
      },
    ];
    if (g.state === 'requestable') {
      items.push({
        icon: 'request',
        label: 'בקש קובץ',
        onClick: () => this.store.dispatch({ type: 'REQUEST_FILE', name: g.name }),
      });
    } else if (g.state === 'present') {
      items.push({ icon: 'download', label: 'הורד קובץ', onClick: () => this.store.push('מוריד את ' + g.name) });
    }
    items.push({ sep: true });
    items.push({
      icon: 'copy',
      label: 'העתק פרטי קובץ',
      onClick: () => {
        navigator.clipboard?.writeText(`${g.name} · ${g.size} · ${stateLabel(g.state)}`);
        this.store.push('פרטי הקובץ הועתקו');
      },
    });
    this.ctx.open({ x: e.clientX, y: e.clientY, items });
  }
}
