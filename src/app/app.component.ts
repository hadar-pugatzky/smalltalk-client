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
import { UsersStore } from '@core/state/users.store';
import { LIST_PANE_MIN_WIDTH } from '@core/consts/layout.consts';
import { Nickname } from '@core/domain/nickname.util';
import { stateLabel } from '@core/domain/file-kinds.util';
import { ContextMenuService } from '@core/services/context-menu.service';
import { EasterEggService } from '@core/services/easter-egg.service';
import { LogoGuideService } from '@core/services/logo-guide.service';
import { LegacyBridge } from '@core/services/legacy-bridge.service';
import { AppStore, copyMessageDetails } from '@core/state/app.store';
import { AppSleepComponent } from '@features/easter-eggs/organisms/app-sleep/app-sleep.component';
import { ConversationBuildupComponent } from '@features/conversation/molecules/conversation-buildup/conversation-buildup.component';
import { WordmarkComponent } from '@features/layout/atoms/wordmark/wordmark.component';
import { ContextMenuComponent } from '@features/layout/molecules/context-menu/context-menu.component';
import { NicknameEditorComponent } from '@features/layout/molecules/nickname-editor/nickname-editor.component';
import { ToastsComponent } from '@features/layout/molecules/toasts/toasts.component';
import { LogoGuideComponent } from '@features/layout/organisms/logo-guide/logo-guide.component';
import { NavbarComponent } from '@features/layout/organisms/navbar/navbar.component';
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
import { AlertsPageComponent } from '@core/routes/alerts/alerts-page.component';
import { MenuItem } from '@core/types/ui.types';

/** Template · application shell (nav drawer · top bar · panes · conversation · overlays) */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    AppSleepComponent,
    ConversationBuildupComponent,
    WordmarkComponent,
    ContextMenuComponent,
    NicknameEditorComponent,
    ToastsComponent,
    NavbarComponent,
    LogoGuideComponent,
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
    AlertsPageComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  // Holds the app-wide rules no single component owns: keyboard/tour engine classes, page-level
  // states, cross-component selectors, keyframes and rules whose order matters across components.
  encapsulation: ViewEncapsulation.None,
  styleUrl: './app.component.scss',
  templateUrl: './app.component.html',
})
export class AppComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly _usersStore = inject(UsersStore);
  public readonly store = inject(AppStore);
  public readonly context = inject(ContextMenuService);
  public readonly easterEggs = inject(EasterEggService);
  private readonly _logoGuide = inject(LogoGuideService);
  private _bridge = inject(LegacyBridge);
  private _$mainElement = viewChild<ElementRef<HTMLElement>>('main');
  public readonly $nicknameEdit = signal<{ id: string; rect: DOMRect; openedAt: number } | null>(null);
  public readonly $mainWidth = signal(0);
  private _resizeObserver: ResizeObserver | null = null;
  private _lastWidths: Record<string, number> = {};
  private _$nicknameVersion = signal(0);
  private _unsubscribeNickname: (() => void) | null = null;

  public readonly $onProfile = computed(() => {
    const page = this.store.$state().page;
    return page === 'profile';
  });
  /** pages about the whole account, not one app: no top bar */
  public readonly $isBarHidden = computed(() => this.$onProfile() || this.store.$state().page === 'alerts');
  /** pane widths; on narrow screens users+chats share at most 52% of the main area */
  public readonly $layout = computed(() => {
    const paneWidths = this.store.$paneWidths(),
      isComplexSearchOn = this.store.$complexSearchOn(),
      isUserOpen = this.store.$userOpen(),
      isChatOpen = this.store.$chatOpen(),
      isResultsOpen = this.store.$resultsOpen(),
      isFiltersOpen = this.store.$filtersOpen(),
      mainWidth = this.$mainWidth();
    const resultsWidth = isResultsOpen ? paneWidths.results : 42,
      filtersWidth = isFiltersOpen ? paneWidths.filters : 42;
    const capsule =
      !isComplexSearchOn && mainWidth && window.innerWidth <= 1240 ? Math.round(mainWidth * 0.52) : Infinity;
    const avail = capsule - (isUserOpen ? 14 : 42) - (isChatOpen ? 14 : 42),
      want = (isUserOpen ? paneWidths.users : 0) + (isChatOpen ? paneWidths.chat : 0);
    const fit = want > 0 && avail < want ? Math.max(0, avail) / want : 1;
    // a list column never gets narrower than its minimum: when there is no room, the conversation gives way
    const userWidth = isUserOpen ? Math.max(LIST_PANE_MIN_WIDTH, Math.round(paneWidths.users * fit)) : 42,
      chatWidth = isChatOpen ? Math.max(LIST_PANE_MIN_WIDTH, Math.round(paneWidths.chat * fit)) : 42;
    const lastWidths = this._lastWidths;
    if (isUserOpen) {
      lastWidths['users'] = userWidth;
    }
    if (isChatOpen) {
      lastWidths['chat'] = chatWidth;
    }
    if (isResultsOpen) {
      lastWidths['results'] = resultsWidth;
    }
    if (isFiltersOpen) {
      lastWidths['filters'] = filtersWidth;
    }
    const zoneWidth = isComplexSearchOn
      ? resultsWidth + filtersWidth + (isResultsOpen ? 14 : 0) + (isFiltersOpen ? 14 : 0)
      : userWidth + (isUserOpen ? 14 : 0) + chatWidth + (isChatOpen ? 14 : 0);
    return {
      resultsWidth: resultsWidth,
      filtersWidth: filtersWidth,
      usersWidth: userWidth,
      chatWidth: chatWidth,
      zoneWidth: zoneWidth,
    };
  });
  public paneMin(open: boolean, pane: string, width: number): number {
    return open ? width : this._lastWidths[pane] || (this.store.$paneWidths() as any)[pane];
  }

  /** the users and chats columns are empty until an app is chosen: a click there makes the logo say so */
  @HostListener('click', ['$event'])
  public onColumnsClick(event: MouseEvent): void {
    const isInColumns = !!(event.target as Element).closest('.pane-zone');
    if (isInColumns && this.store.$state().appId === 'none' && !this.store.$complexSearchOn()) {
      this._logoGuide.nudge(event.clientX);
    }
  }

  /** the chats column belongs to a user: with nobody picked, the users column opens instead, to pick one */
  public openChats(): void {
    if (this.store.$state().subjectId) {
      this.store.setChatOpen(true);
      return;
    }
    this.store.setUsersOpen(true);
    if (this.store.$userOpen()) {
      this.store.push('בחר משתמש כדי לראות את הצ׳אטים שלו', 'user');
    }
  }

  public ngOnInit(): void {
    this._bridge.setPanes({
      users: (isOpen) => this.store.setUsersOpen(isOpen),
      chat: (isOpen) => this.store.setChatOpen(isOpen),
    });
    (window as any).STCollapsePanes = () => this.store.collapsePanes();
    this._unsubscribeNickname = Nickname.subscribe(() =>
      this._$nicknameVersion.update((version) => version + 1),
    ) as any;
  }
  public ngAfterViewInit(): void {
    this._resizeObserver = new ResizeObserver(() => {
      const element = this._$mainElement()?.nativeElement;
      if (element) {
        this.$mainWidth.set(Math.round(element.getBoundingClientRect().width));
      }
    });
    const watch = () => {
      const element = this._$mainElement()?.nativeElement;
      this._resizeObserver?.disconnect();
      if (element) {
        this._resizeObserver?.observe(element);
      }
    };
    watch();
    setInterval(watch, 1500);
    this._bridge.start();
  }
  public ngOnDestroy(): void {
    this._resizeObserver?.disconnect();
    this._unsubscribeNickname?.();
  }

  /* ----- global keys ----- */
  @HostListener('window:keydown', ['$event'])
  public onKey(event: KeyboardEvent): void {
    const appState = this.store.$state();
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyI' && Nickname.inGroup) {
      event.preventDefault();
      Nickname.setShow(!Nickname.show);
      this.store.push(Nickname.show ? 'הכינויים מוצגים' : 'מוצגים שמות מקוריים');
      return;
    }
    if (
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      (event.code === 'KeyU' || event.code === 'KeyC')
    ) {
      event.preventDefault();
      if (this.store.$state().appId === 'none') {
        this._logoGuide.nudge(window.innerWidth / 2);
      } else if (event.code === 'KeyU') {
        this.store.setUsersOpen(!this.store.$userOpen());
      } else if (this.store.$chatOpen()) {
        this.store.setChatOpen(false);
      } else {
        this.openChats();
      }
      return;
    }
    if (event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      if (event.code === 'KeyR') {
        event.preventDefault();
        this.store.$resultsOpen.update((isOpen) => !isOpen);
      } else if (event.code === 'KeyF') {
        event.preventDefault();
        const isFiltersVisible = this.store.$filtersOpen();
        if (!isFiltersVisible) {
          this.store.$resultsOpen.set(false);
        } else {
          this.store.revertDraft();
        }
        this.store.$filtersOpen.set(!isFiltersVisible);
      }
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.code === 'KeyF') {
      if (document.querySelector('.viewer')) {
        return;
      }
      event.preventDefault();
      if ((appState.page === 'chats' || !appState.page) && appState.activeChat) {
        if (!appState.chatSearchOpen) {
          this.store.set({ chatSearchOpen: true });
        }
        requestAnimationFrame(() => {
          const input = document.querySelector<HTMLInputElement>('.chat-search input');
          if (input) {
            input.focus();
            input.select();
          }
        });
      } else {
        const input = document.querySelector<HTMLInputElement>('.global-search input');
        if (input) {
          input.focus();
          input.select();
        }
      }
    }
  }

  /* ----- name menu (person names everywhere) ----- */
  @HostListener('window:st-namemenu', ['$event'])
  public onNameMenu(event: CustomEvent): void {
    const nickname = Nickname,
      { id, x, y, rect, extra } = event.detail,
      record = nickname.record(id),
      person: any = this._usersStore.userOrPerson(id);
    const clip = (text: string, message: string) => {
      navigator.clipboard?.writeText(text);
      this.store.push(message);
    };
    const items: MenuItem[] = [
      {
        icon: 'tag',
        label: record ? 'ערוך כינוי…' : 'תן כינוי…',
        onClick: () => this.$nicknameEdit.set({ id, rect, openedAt: Date.now() }),
      },
    ];
    if (record) {
      items.push({
        icon: 'trash',
        label: 'הסר כינוי',
        danger: true,
        onClick: () => {
          const nicknameRecord = nickname.remove(id);
          this.store.push('הכינוי הוסר', 'check', {
            label: 'בטל',
            onClick: () => nickname.restore(id, nicknameRecord),
          });
        },
      });
    }
    if (extra && extra.length) {
      items.push({ isSeparator: true }, ...extra);
    }
    items.push({ isSeparator: true });
    if (record) {
      items.push({ icon: 'copy', label: 'העתק כינוי', onClick: () => clip(record.nickname, 'הכינוי הועתק') });
    }
    items.push({
      icon: 'copy',
      label: record ? 'העתק שם מקורי' : 'העתק שם',
      onClick: () => clip(nickname.originalName(id), 'השם הועתק'),
    });
    this.context.open({
      x,
      y,
      items,
      head: record ? record.nickname + ' · מקור: ' + nickname.originalName(id) : nickname.originalName(id),
    });
  }
  @HostListener('window:app-nickname-edit', ['$event'])
  public onNicknameEdit(event: CustomEvent): void {
    this.$nicknameEdit.set({ ...event.detail, openedAt: event.detail.openedAt || Date.now() });
  }

  /* ----- context menus ----- */
  public openMessageMenu(event: MouseEvent, message: any): void {
    event.preventDefault();
    event.stopPropagation();
    const appState = this.store.$state(),
      chat = this.store.$activeChat()!,
      attachment = message.attach;
    const items: MenuItem[] = [
      {
        icon: 'pin',
        label: appState.markedMessageId === message.id ? 'בטל סימון' : 'סמן הודעה',
        shortcut: 'Alt+M',
        onClick: () => this.store.dispatch({ type: 'MARK_MESSAGE', msgId: message.id }),
      },
      {
        icon: 'copy',
        label: 'העתק פרטי הודעה',
        shortcut: 'Alt+⇧C',
        onClick: () => {
          copyMessageDetails(message, chat, this._usersStore.userOrPerson(message.sender));
          this.store.push('פרטי ההודעה הועתקו');
        },
      },
    ];
    if (attachment) {
      items.push({ isSeparator: true });
      if (attachment.state === 'present') {
        items.push({
          icon: 'download',
          label: 'הורד קובץ',
          onClick: () => this.store.push('מוריד את ' + attachment.name),
        });
      } else if (attachment.state === 'requestable') {
        items.push({
          icon: 'request',
          label: 'בקש קובץ',
          onClick: () => this.store.dispatch({ type: 'REQUEST_FILE', name: attachment.name }),
        });
      } else {
        items.push({ icon: 'close', label: 'הקובץ אינו זמין', disabled: true });
      }
    }
    items.push({ isSeparator: true });
    items.push({
      icon: 'link',
      label: 'העתק קישור להודעה',
      shortcut: 'Alt+L',
      onClick: () => {
        navigator.clipboard?.writeText(`smalltalk://${chat.app.id}/${chat.id}/${message.id}`);
        this.store.push('הקישור הועתק');
      },
    });
    this.context.open({ x: event.clientX, y: event.clientY, items });
  }
  public openFileMenu(event: MouseEvent, item: any): void {
    event.preventDefault();
    event.stopPropagation();
    const chat = this.store.$activeChat()!;
    const items: MenuItem[] = [
      {
        icon: 'goto',
        label: 'מעבר להודעה בצ׳אט',
        onClick: () => this.store.dispatch({ type: 'SCROLL_TO_MESSAGE', chatId: chat.id, msgId: item.msgId }),
      },
    ];
    if (item.state === 'requestable') {
      items.push({
        icon: 'request',
        label: 'בקש קובץ',
        onClick: () => this.store.dispatch({ type: 'REQUEST_FILE', name: item.name }),
      });
    } else if (item.state === 'present') {
      items.push({ icon: 'download', label: 'הורד קובץ', onClick: () => this.store.push('מוריד את ' + item.name) });
    }
    items.push({ isSeparator: true });
    items.push({
      icon: 'copy',
      label: 'העתק פרטי קובץ',
      onClick: () => {
        navigator.clipboard?.writeText(`${item.name} · ${item.size} · ${stateLabel(item.state)}`);
        this.store.push('פרטי הקובץ הועתקו');
      },
    });
    this.context.open({ x: event.clientX, y: event.clientY, items });
  }
}
