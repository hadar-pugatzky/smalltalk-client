import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { PeopleStore } from '@core/state/people.store';
import { UsersStore } from '@core/state/users.store';
import { Nickname } from '@core/domain/nickname.util';
import { messageMatchSource } from '@core/domain/list-search.util';
import { AppStore } from '@core/state/app.store';
import { SearchStore } from '@core/state/search.store';
import { ChatsStore } from '@core/state/chats.store';
import {
  hasGeneratedText,
  isSearchLoading,
  mergeMatchRecords,
  sliceHits,
  toMatchRecords,
} from '@core/domain/search.util';
import { searchSkeleton, skeletonOwner } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightComponent } from '@shared/atoms/highlight/highlight.component';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SectionInfoComponent } from '@shared/atoms/section-info/section-info.component';
import { SkeletonChatRowsComponent } from '@shared/molecules/skeletons/skeleton-chat-rows.component';
import { InfiniteSentinelComponent, Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { ChatRowComponent } from '@features/chats/molecules/chat-row/chat-row.component';
import { SmartSummaryBarComponent } from '@features/smart-summary/organisms/smart-summary/smart-summary-bar.component';
import { SmartSummaryPanelComponent } from '@features/smart-summary/organisms/smart-summary/smart-summary-panel.component';
import { ComplexSearchResultListComponent } from './complex-search-result-list.component';
import { NgTemplateOutlet } from '@angular/common';
import { Chat } from '@core/types/chat.types';
import { SKELETON_MILLISECONDS } from '@core/consts/skeleton-clock.consts';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/** Organism · the chats column: chats of the picked user, list search (chats → users → messages), sender drill-down, smart summary. */
@Component({
  selector: 'app-chat-list',
  standalone: true,
  imports: [
    StopClickDirective,
    IconComponent,
    AvatarComponent,
    HighlightComponent,
    SkeletonComponent,
    SectionInfoComponent,
    SkeletonChatRowsComponent,
    InfiniteSentinelComponent,
    ChatRowComponent,
    SmartSummaryBarComponent,
    SmartSummaryPanelComponent,
    ComplexSearchResultListComponent,
    NgTemplateOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './chat-list.component.scss',
  templateUrl: './chat-list.component.html',
})
export class ChatListComponent implements OnDestroy {
  private readonly _peopleStore = inject(PeopleStore);
  private readonly _usersStore = inject(UsersStore);
  public readonly store = inject(AppStore);
  private _searchStore = inject(SearchStore);
  private readonly _chatsStore = inject(ChatsStore);
  private _$scrollRef = viewChild<ElementRef<HTMLElement>>('scroll');

  public readonly $state = computed(() => this.store.$state());
  public readonly $chats = computed(() => this.store.$visibleChats());
  public readonly $filter = signal<'all' | 'unread' | 'groups'>('all');
  /** the search under the "צ׳אטים" title (`combinedSearchQuery`) */
  public readonly $listSearch = computed(() => this._searchStore.combinedSearchText());
  public readonly $searchTerm = computed(() => this.$listSearch().trim().toLowerCase());
  public readonly $subject = computed<any>(() =>
    this.$state().subjectId ? this._usersStore.userOrPerson(this.$state().subjectId!) : null,
  );
  public readonly $noApp = computed(() => this.$state().appId === 'none');
  private _searchTermLoading = searchSkeleton(() => this.$listSearch());
  public readonly $messagesLoading = computed(() =>
    isSearchLoading(this._searchStore.searchMapper().combinedSearchQuery),
  );
  public readonly $loading = computed(
    () =>
      skeletonOwner(
        'chats',
        this.$state().subjectId +
          '|' +
          this.$state().appId +
          '|' +
          this.$filter() +
          '|' +
          JSON.stringify(this.$state().range || null),
        SKELETON_MILLISECONDS.chats,
      ) ||
      this._searchTermLoading() ||
      this.$messagesLoading(),
  );
  public readonly $pins = computed(() => this.$state().pinnedChatIds || []);
  public readonly nickname = Nickname;
  public nicknameHidden = () => {
    Nickname.version();
    return Nickname.inGroup && !Nickname.show;
  };

  public readonly $chatMatches = computed(() => {
    const filter = this.$filter(),
      searchTerm = this.$searchTerm(),
      pins = this.$pins();
    const list = this.$chats()
      .filter((chat) => (filter === 'unread' ? chat.unread > 0 : filter === 'groups' ? chat.type === 'group' : true))
      .filter(
        (chat) =>
          !searchTerm ||
          chat.title.toLowerCase().includes(searchTerm) ||
          chat.preview.toLowerCase().includes(searchTerm),
      );
    const rank = (chat: Chat) => {
      const pinIndex = pins.indexOf(chat.id);
      return pinIndex < 0 ? 1e6 : pinIndex;
    };
    return list.slice().sort((firstChat, secondChat) => rank(firstChat) - rank(secondChat));
  });
  public readonly $pinnedCount = computed(
    () => this.$chatMatches().filter((chat) => this.$pins().includes(chat.id)).length,
  );
  /** the server's hits for the chats search, in the picked contact's visible chats */
  public readonly $messageMatches = computed(() => {
    const searchTerm = this.$searchTerm();
    if (!searchTerm) {
      return [];
    }
    const chats = this.$chats();
    const visibleChatIds = new Set(chats.map((chat) => chat.id));
    const serverMatches = toMatchRecords(sliceHits(this._searchStore.searchMapper().combinedSearchQuery), (chatId) =>
      this._chatsStore.chatById(chatId),
    );
    /* TEMPORARY: words only in browser-generated text (transcripts, file text) are not on the server */
    const generatedMatches = chats.flatMap((chat) =>
      chat.days.flatMap((day) =>
        day.msgs
          .map((message, index) => ({
            chat,
            day,
            message,
            before: day.msgs[index - 1] || null,
            after: day.msgs[index + 1] || null,
          }))
          .filter(
            (matchRecord) =>
              hasGeneratedText(matchRecord.message) && !!messageMatchSource(matchRecord.message, searchTerm),
          ),
      ),
    );
    return mergeMatchRecords(serverMatches, generatedMatches)
      .filter((matchRecord) => visibleChatIds.has(matchRecord.chat.id))
      .map((matchRecord) => {
        const source = messageMatchSource(matchRecord.message, searchTerm) || { text: matchRecord.message.text };
        return {
          chat: matchRecord.chat,
          message: matchRecord.message,
          day: matchRecord.day,
          sender: this._peopleStore.person(matchRecord.message.sender),
          text: source.text,
          source,
        };
      });
  });
  public readonly $sectionShut = signal<Record<string, boolean>>({});
  public readonly $viewedSenderId = signal<string | null>(null);
  public readonly $savedSearchDirection = signal('');
  private _resultsTop = 0;
  public readonly $userMatches = computed(() => {
    const searchTerm = this.$searchTerm();
    if (!searchTerm) {
      return [];
    }
    const count = new Map<string, number>(),
      subject = this.$subject(),
      chats = this.$chats();
    chats.forEach((chat) =>
      chat.days.forEach((chatDay) =>
        chatDay.msgs.forEach((message) => count.set(message.sender, (count.get(message.sender) || 0) + 1)),
      ),
    );
    const ids = new Set<string>();
    chats.forEach((chat) => (chat.participants || []).forEach((participantId) => ids.add(participantId)));
    return [...ids]
      .map((id) => ({ id, person: this._peopleStore.person(id) as any, count: count.get(id) || 0 }))
      .filter(
        (sender) =>
          sender.person &&
          (subject ? sender.person.name !== subject.name : true) &&
          ((sender.person.name || '').toLowerCase().includes(searchTerm) ||
            (sender.person.phone || '').replace(/\D/g, '').includes(searchTerm.replace(/\D/g, '') || '\u0000')),
      )
      .sort((first, second) => second.count - first.count);
  });
  public readonly $senderMessages = computed(() => {
    const viewedSenderId = this.$viewedSenderId();
    if (!viewedSenderId) {
      return [];
    }
    const out: any[] = [];
    this.$chats().forEach((chat) =>
      chat.days.forEach((chatDay) =>
        chatDay.msgs.forEach((message: any) => {
          if (message.sender === viewedSenderId) {
            out.push({
              chat: chat,
              message: message,
              day: chatDay,
              text: message.text || message.translation || (message.attach ? message.attach.name : ''),
            });
          }
        }),
      ),
    );
    return out.reverse();
  });
  public readonly $savedSearch = computed<any>(() =>
    this.$viewedSenderId() ? this._peopleStore.person(this.$viewedSenderId()!) : null,
  );
  public readonly $savedSearchLoading = computed(
    () => skeletonOwner('senderView', this.$viewedSenderId(), 750) && !!this.$savedSearch(),
  );
  private _$infiniteKey = computed(
    () =>
      (this.$state().subjectId || '') +
      '|' +
      this.$state().appId +
      '|' +
      this.$searchTerm() +
      '|' +
      this.$filter() +
      '|' +
      JSON.stringify(this.$state().range || null),
  );
  public readonly chatInfinite = new Infinite<Chat>(
    () => this.$chatMatches(),
    () => this._$infiniteKey(),
    20,
  );
  public readonly userInfinite = new Infinite<any>(
    () => this.$userMatches(),
    () => this._$infiniteKey(),
    5,
    10,
  );
  public readonly messageInfinite = new Infinite<any>(
    () => this.$messageMatches(),
    () => this._$infiniteKey(),
    15,
  );
  public readonly savedSearchInfinite = new Infinite<any>(
    () => this.$senderMessages(),
    () => this._$infiniteKey() + '|' + this.$viewedSenderId(),
    20,
  );
  // sections load in order; a collapsed section counts as done so the next one starts loading
  public readonly $showUsers = computed(
    () => !this.chatInfinite.$more() || (!!this.$searchTerm() && !!this.$sectionShut()['chats']),
  );
  public readonly $showMessages = computed(
    () => this.$showUsers() && (!this.userInfinite.$more() || !!this.$sectionShut()['users']),
  );

  // smart summary
  public readonly $smartSummaryDays = computed(() => this.$state().smartSummaryDays || 0);
  public readonly $smartSummaryOn = computed(
    () => this.$smartSummaryDays() > 0 && !this.$savedSearch() && !this.$loading(),
  );
  public readonly $smartSummaryOpen = signal<Set<string>>(new Set());
  public readonly $smartSummaryOpenCount = computed(
    () => this.$chatMatches().filter((chat) => this.$smartSummaryOpen().has(chat.id)).length,
  );
  private _keyboardScroll: string | null = null;

  constructor() {
    effect(() => {
      this.$state().subjectId;
      this.$state().appId;
      this.$listSearch();
      untracked(() => {
        this.$savedSearchDirection.set('');
        this.$viewedSenderId.set(null);
      });
    });
    effect(() => {
      this.$state().subjectId;
      this.$state().appId;
      this.$smartSummaryDays();
      untracked(() => this.$smartSummaryOpen.set(new Set()));
    });
    effect(() => {
      const id = this.$state().activeChat;
      if (!this._keyboardScroll || id !== this._keyboardScroll) {
        return;
      }
      this._keyboardScroll = null;
      requestAnimationFrame(() => {
        const scroller = this._$scrollRef()?.nativeElement,
          row = scroller && (scroller.querySelector('[data-chat-id="' + id + '"]') as HTMLElement);
        if (!scroller || !row) {
          return;
        }
        const scrollerRect = scroller.getBoundingClientRect(),
          rowRect = row.getBoundingClientRect();
        const next = row.nextElementSibling,
          panelBottom =
            next && next.classList.contains('smart-summary-panel')
              ? next.getBoundingClientRect().bottom
              : rowRect.bottom;
        if (rowRect.top < scrollerRect.top) {
          scroller.scrollTop += rowRect.top - scrollerRect.top - 4;
        } else if (panelBottom > scrollerRect.bottom) {
          scroller.scrollTop += Math.min(panelBottom - scrollerRect.bottom + 4, rowRect.top - scrollerRect.top - 4);
        }
      });
    });
  }

  public setSenderView(id: string | null): void {
    const scroller = this._$scrollRef()?.nativeElement;
    if (id) {
      this.$savedSearchDirection.set('forward');
      if (scroller) {
        this._resultsTop = scroller.scrollTop;
      }
    } else {
      this.$savedSearchDirection.set('back');
    }
    this.$viewedSenderId.set(id);
    requestAnimationFrame(() => {
      const element = this._$scrollRef()?.nativeElement;
      if (element) {
        element.scrollTop = id ? 0 : this._resultsTop;
      }
    });
  }
  public toggleSection(key: string, anchor: Element | null): void {
    this.$sectionShut.update((shut) => ({ ...shut, [key]: !shut[key] }));
    requestAnimationFrame(() => {
      const element = this._$scrollRef()?.nativeElement;
      if (!element || !anchor) {
        return;
      }
      const offset = anchor.getBoundingClientRect().top - element.getBoundingClientRect().top;
      if (offset < 0) {
        element.scrollTop += offset;
      }
    });
  }
  public smartSummaryToggle(id: string, isOpen?: boolean): void {
    this.$smartSummaryOpen.update((open) => {
      const next = new Set(open);
      (isOpen === undefined ? !next.has(id) : isOpen) ? next.add(id) : next.delete(id);
      return next;
    });
  }
  public smartSummaryAll(isOpen: boolean): void {
    this.$smartSummaryOpen.set(isOpen ? new Set(this.$chatMatches().map((chat) => chat.id)) : new Set());
  }

  @HostListener('window:keydown', ['$event']) public onKey(event: KeyboardEvent): void {
    if (this.store.$complexSearchRun()) {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const element = event.target as HTMLElement;
    if (
      element &&
      (element.tagName === 'INPUT' ||
        element.tagName === 'TEXTAREA' ||
        element.tagName === 'SELECT' ||
        element.isContentEditable)
    ) {
      return;
    }
    const list = this.$chatMatches();
    if (!(this.$subject() && !this.$searchTerm() && !this.$savedSearch()) || !list.length) {
      return;
    }
    const index = list.findIndex((chat) => chat.id === this.$state().activeChat);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const nextIndex =
        index < 0 ? 0 : Math.max(0, Math.min(list.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
      this._keyboardScroll = list[nextIndex].id;
      this.store.dispatch({ type: 'OPEN_CHAT', chatId: list[nextIndex].id });
    } else if (this.$smartSummaryOn() && index >= 0 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      this.smartSummaryToggle(list[index].id, event.key === 'ArrowLeft');
    }
  }
  public setSearch(value: string): void {
    this.store.setListSearch(value);
  }
  public ngOnDestroy(): void {
    [this.chatInfinite, this.userInfinite, this.messageInfinite, this.savedSearchInfinite].forEach((infinite) =>
      infinite.destroy(),
    );
  }
}
