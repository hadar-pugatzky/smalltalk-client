import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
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
import { SearchWindowComponent } from '@features/search/organisms/search-window/search-window.component';
import {
  FacetSidebarComponent,
  PaneDividerComponent,
  PaneRailComponent,
} from '@features/search/organisms/facets/facet-sidebar.component';
import { DetailsSlotComponent } from '@features/layout/organisms/details-slot/details-slot.component';
import { ProfilePageComponent } from '@core/routes/profile/profile.components';
import { QueuesPageComponent } from '@core/routes/queues/queues-page.component';
import { MenuItem } from '@core/services/context-menu.types';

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
    SearchWindowComponent,
    FacetSidebarComponent,
    PaneDividerComponent,
    PaneRailComponent,
    DetailsSlotComponent,
    ProfilePageComponent,
    QueuesPageComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let s = store.st();
    @let pw = store.pw();
    @let cxOn = store.cxOn();
    @let usrOpen = store.usrOpen();
    @let chatOpen = store.chatOpen();
    @let resOpen = store.resOpen();
    @let filOpen = store.filOpen();
    @let L = lay();
    <div class="app app-row">
      <st-nav-drawer
        [mini]="store.navMini()"
        [w]="pw.nav"
      />
      <st-pane-divider
        side="nav"
        [open]="!store.navMini()"
        [always]="true"
        [minW]="62"
        [maxW]="360"
        (resized)="store.setPw('nav', $event)"
        (closed)="store.setNavMini(true)"
        (opened)="store.setNavMini(false)"
      />
      <div class="app-col">
        @if (!onProfile()) {
          <st-top-bar />
        }
        <div class="app-shell">
          @if (onProfile()) {
            <div class="main"><st-profile-page /></div>
          } @else if (s.page === 'queues') {
            <div class="main"><st-queues-page /></div>
          } @else {
            <div
              class="main"
              #main
            >
              <div
                [class]="
                  'fr-zone ' +
                  (cxOn
                    ? 'cx' + (resOpen && filOpen ? ' both' : !resOpen && !filOpen ? ' none' : '')
                    : 'plain usr' + (usrOpen ? ' wide' : ''))
                "
                [style.flex]="(cxOn ? '0 0 ' : '0 1 ') + L.zoneW + 'px'"
                [style.width.px]="L.zoneW"
              >
                @if (!cxOn) {
                  <div
                    class="fr-slot"
                    [style.flex]="'0 0 ' + L.usrW + 'px'"
                    [style.width.px]="L.usrW"
                  >
                    <st-pane-rail
                      kind="usr"
                      icon="user"
                      label="משתמשים"
                      [hidden]="usrOpen"
                      [n]="0"
                      (pick)="store.usrOpen.set(true)"
                    />
                    <div
                      class="fr-pane"
                      [class.fr-off]="!usrOpen"
                      [style.min-width.px]="paneMin(usrOpen, 'usr', L.usrW)"
                    >
                      <st-subject-list />
                    </div>
                  </div>
                  @if (usrOpen) {
                    <st-pane-divider
                      side="usr"
                      [open]="true"
                      (closed)="store.usrOpen.set(false)"
                      (resized)="store.setPw('usr', $event)"
                    />
                  }
                }
                <div
                  class="fr-slot"
                  [class.is-rail]="!cxOn && !chatOpen"
                  [style.flex]="cxOn ? '0 0 ' + L.resW + 'px' : (chatOpen ? '0 1 ' : '0 0 ') + L.chatW + 'px'"
                  [style.width.px]="cxOn ? L.resW : L.chatW"
                  [style.min-width.px]="cxOn ? null : 0"
                >
                  @if (cxOn) {
                    <st-pane-rail
                      kind="res"
                      icon="msgmatch"
                      label="תוצאות"
                      [hidden]="resOpen"
                      [n]="s.cxRan?.results.length || 0"
                      (pick)="store.resOpen.set(true)"
                    />
                  } @else {
                    <st-pane-rail
                      kind="chat"
                      icon="msgmatch"
                      label="צ׳אטים"
                      [hidden]="chatOpen"
                      [n]="store.visibleChats().length"
                      (pick)="store.chatOpen.set(true)"
                    />
                  }
                  <div
                    class="fr-pane"
                    [class.fr-off]="!(cxOn ? resOpen : chatOpen)"
                    [style.min-width.px]="cxOn ? paneMin(resOpen, 'res', L.resW) : paneMin(chatOpen, 'chat', L.chatW)"
                  >
                    @for (k of [store.reload()]; track k) {
                      <st-chat-list />
                    }
                  </div>
                </div>
                @if (!cxOn && chatOpen) {
                  <st-pane-divider
                    side="chat"
                    [open]="true"
                    (closed)="store.chatOpen.set(false)"
                    (resized)="store.setPw('chat', $event)"
                  />
                }
                @if (cxOn) {
                  @if (resOpen) {
                    <st-pane-divider
                      side="res"
                      [open]="true"
                      (closed)="store.resOpen.set(false)"
                      (resized)="store.setPw('res', $event)"
                    />
                  }
                  <div
                    class="fr-slot"
                    [style.flex]="'0 0 ' + L.filW + 'px'"
                    [style.width.px]="L.filW"
                  >
                    <st-pane-rail
                      kind="fil"
                      icon="filter"
                      label="סינון"
                      [n]="0"
                      [hidden]="filOpen"
                      (pick)="store.setPanes(false, true)"
                    />
                    <div
                      class="fr-pane"
                      [class.fr-off]="!filOpen"
                      [style.min-width.px]="paneMin(filOpen, 'fil', L.filW)"
                    >
                      <st-facet-sidebar (apply)="store.applyDraft()" />
                    </div>
                  </div>
                  @if (filOpen) {
                    <st-pane-divider
                      side="fil"
                      [open]="true"
                      (closed)="store.revertDraft(); store.filOpen.set(false)"
                      (resized)="store.setPw('fil', $event)"
                    />
                  }
                }
              </div>
              @if (store.activeChat(); as ac) {
                <st-conversation
                  [chat]="ac"
                  (msgContext)="openMsgMenu($event.e, $event.m)"
                />
                <st-details-slot
                  [open]="s.detailsOpen"
                  [wide]="s.detailsWide"
                  ><st-details-pane
                    [chat]="ac"
                    (fileContext)="openFileMenu($event.e, $event.g)"
                /></st-details-slot>
              } @else {
                <div class="pane-convo">
                  <div class="convo-empty">
                    <div class="big">
                      <svg
                        st-icon
                        [name]="s.subjectId ? 'msgmatch' : 'user'"
                        [size]="44"
                      ></svg>
                    </div>
                    <h2>Smalltalk</h2>
                    <p>
                      {{
                        s.subjectId
                          ? 'בחר צ׳אט מהרשימה כדי לצפות בהודעות של המשתמש שנבחר.'
                          : 'בחר תחילה משתמש בעמודה השמאלית, ואז בחר את הצ׳אט שלו — או הרץ חיפוש מורכב על כל ההודעות.'
                      }}
                    </p>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>

      @if (s.cxOpen) {
        @for (k of [s.cxKey]; track k) {
          <st-search-window />
        }
      }
      @if (s.viewer) {
        <st-file-viewer />
      }
      @if (ctx.menu(); as m) {
        <st-context-menu
          [x]="m.x"
          [y]="m.y"
          [items]="m.items"
          [head]="m.head"
          (closed)="ctx.close()"
        />
      }
      @if (nkEdit(); as ne) {
        @for (k of [ne.id + ne.t]; track k) {
          <st-nick-editor
            [id]="ne.id"
            [rect]="ne.rect"
            (closed)="nkEdit.set(null)"
          />
        }
      }
      <st-toasts />
    </div>`,
})
export class AppComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly store = inject(AppStore);
  readonly ctx = inject(ContextMenuService);
  private bridge = inject(LegacyBridge);
  private mainEl = viewChild<ElementRef<HTMLElement>>('main');
  readonly nkEdit = signal<{ id: string; rect: DOMRect; t: number } | null>(null);
  readonly mainW = signal(0);
  private ro: ResizeObserver | null = null;
  private lastW: Record<string, number> = {};
  private nkV = signal(0);
  private unsubNick: (() => void) | null = null;

  readonly onProfile = computed(() => {
    const p = this.store.st().page;
    return p === 'profile' || p === 'alerts';
  });
  /** pane widths; on narrow screens users+chats share at most 52% of the main area */
  readonly lay = computed(() => {
    const pw = this.store.pw(),
      cxOn = this.store.cxOn(),
      uo = this.store.usrOpen(),
      co = this.store.chatOpen(),
      ro = this.store.resOpen(),
      fo = this.store.filOpen(),
      mainW = this.mainW();
    const resW = ro ? pw.res : 42,
      filW = fo ? pw.fil : 42;
    const cap = !cxOn && mainW && window.innerWidth <= 1240 ? Math.round(mainW * 0.52) : Infinity;
    const avail = cap - (uo ? 14 : 42) - (co ? 14 : 42),
      want = (uo ? pw.usr : 0) + (co ? pw.chat : 0);
    const fit = want > 0 && avail < want ? Math.max(0, avail) / want : 1;
    const usrW = uo ? Math.round(pw.usr * fit) : 42,
      chatW = co ? Math.round(pw.chat * fit) : 42;
    const L = this.lastW;
    if (uo) L['usr'] = usrW;
    if (co) L['chat'] = chatW;
    if (ro) L['res'] = resW;
    if (fo) L['fil'] = filW;
    const zoneW = cxOn ? resW + filW + (ro ? 14 : 0) + (fo ? 14 : 0) : usrW + (uo ? 14 : 0) + chatW + (co ? 14 : 0);
    return { resW, filW, usrW, chatW, zoneW };
  });
  paneMin(open: boolean, k: string, w: number): number {
    return open ? w : this.lastW[k] || (this.store.pw() as any)[k];
  }

  ngOnInit(): void {
    this.bridge.setPanes({ usr: (v) => this.store.usrOpen.set(v), chat: (v) => this.store.chatOpen.set(v) });
    (window as any).STCollapsePanes = () => this.store.collapsePanes();
    this.unsubNick = Nick.subscribe(() => this.nkV.update((v) => v + 1)) as any;
    this.runHashQuery();
  }
  ngAfterViewInit(): void {
    this.ro = new ResizeObserver(() => {
      const el = this.mainEl()?.nativeElement;
      if (el) this.mainW.set(Math.round(el.getBoundingClientRect().width));
    });
    const watch = () => {
      const el = this.mainEl()?.nativeElement;
      this.ro?.disconnect();
      if (el) this.ro?.observe(el);
    };
    watch();
    setInterval(watch, 1500);
    this.bridge.start();
  }
  ngOnDestroy(): void {
    this.ro?.disconnect();
    this.unsubNick?.();
  }

  /** a shared query link (#q=…) runs on load */
  private runHashQuery(): void {
    const q: any = readQueryHash();
    if (!q) return;
    const ran = runQuery(q),
      ui = q._ui || {};
    this.store.st.update((s) => ({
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
  onKey(e: KeyboardEvent): void {
    const s = this.store.st();
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyI' && Nick.inGroup) {
      e.preventDefault();
      Nick.setShow(!Nick.show);
      this.store.push(Nick.show ? 'הכינויים מוצגים' : 'מוצגים שמות מקוריים');
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code === 'KeyU' || e.code === 'KeyC')) {
      e.preventDefault();
      (e.code === 'KeyU' ? this.store.usrOpen : this.store.chatOpen).update((v) => !v);
      return;
    }
    if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      if (e.code === 'KeyR') {
        e.preventDefault();
        this.store.resOpen.update((v) => !v);
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        const v = this.store.filOpen();
        if (!v) this.store.resOpen.set(false);
        else this.store.revertDraft();
        this.store.filOpen.set(!v);
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyF') {
      if (document.querySelector('.viewer')) return;
      e.preventDefault();
      if ((s.page === 'chats' || !s.page) && s.activeChat) {
        if (!s.chatSearchOpen) this.store.set({ chatSearchOpen: true });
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
  onNameMenu(e: CustomEvent): void {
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
        onClick: () => this.nkEdit.set({ id, rect, t: Date.now() }),
      },
    ];
    if (r)
      items.push({
        icon: 'trash',
        label: 'הסר כינוי',
        danger: true,
        onClick: () => {
          const prev = N.remove(id);
          this.store.push('הכינוי הוסר', 'check', { label: 'בטל', onClick: () => N.restore(id, prev) });
        },
      });
    if (extra && extra.length) items.push({ sep: true }, ...extra);
    items.push({ sep: true });
    if (r) items.push({ icon: 'copy', label: 'העתק כינוי', onClick: () => clip(r.nickname, 'הכינוי הועתק') });
    items.push({ icon: 'copy', label: r ? 'העתק שם מקורי' : 'העתק שם', onClick: () => clip(N.orig(id), 'השם הועתק') });
    if (p && p.phone) items.push({ icon: 'phone', label: 'העתק מספר', onClick: () => clip(p.phone, 'המספר הועתק') });
    this.ctx.open({
      x,
      y,
      items,
      head: r ? r.nickname + ' · מקור: ' + N.orig(id) : N.orig(id) + (p && p.phone ? ' · ' + p.phone : ''),
    });
  }
  @HostListener('window:st-nickedit', ['$event'])
  onNickEdit(e: CustomEvent): void {
    this.nkEdit.set({ ...e.detail, t: e.detail.t || Date.now() });
  }

  /* ----- context menus ----- */
  openMsgMenu(e: MouseEvent, m: any): void {
    e.preventDefault();
    e.stopPropagation();
    const s = this.store.st(),
      chat = this.store.activeChat()!,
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
      if (att.state === 'present')
        items.push({ icon: 'download', label: 'הורד קובץ', onClick: () => this.store.push('מוריד את ' + att.name) });
      else if (att.state === 'requestable')
        items.push({
          icon: 'request',
          label: 'בקש קובץ',
          onClick: () => this.store.dispatch({ type: 'REQUEST_FILE', name: att.name }),
        });
      else items.push({ icon: 'close', label: 'הקובץ אינו זמין', disabled: true });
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
  openFileMenu(e: MouseEvent, g: any): void {
    e.preventDefault();
    e.stopPropagation();
    const chat = this.store.activeChat()!;
    const items: MenuItem[] = [
      {
        icon: 'goto',
        label: 'מעבר להודעה בצ׳אט',
        onClick: () => this.store.dispatch({ type: 'SCROLL_TO_MSG', chatId: chat.id, msgId: g.msgId }),
      },
    ];
    if (g.state === 'requestable')
      items.push({
        icon: 'request',
        label: 'בקש קובץ',
        onClick: () => this.store.dispatch({ type: 'REQUEST_FILE', name: g.name }),
      });
    else if (g.state === 'present')
      items.push({ icon: 'download', label: 'הורד קובץ', onClick: () => this.store.push('מוריד את ' + g.name) });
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
