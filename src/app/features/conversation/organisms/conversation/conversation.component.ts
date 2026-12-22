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
import { TRANSLATORS } from '@core/consts/translators.consts';
import { PeopleStore } from '@core/state/people.store';
import { Nickname, nicknameOn } from '@core/domain/nickname.util';
import { nameTranslation } from '@core/domain/name-translate.util';
import { hitTerms } from '@core/domain/query.engine';
import { attachContent, attachTranscript } from '@core/domain/file-content.util';
import { SearchStore } from '@core/state/search.store';
import { applyFacets } from '@core/domain/facets.util';
import { AppStore } from '@core/state/app.store';
import { MessagesStore } from '@core/state/messages.store';
import { MessageService } from '@core/services/message.service';
import { firstValueFrom } from 'rxjs';
import { RANGE_WIDEN_MESSAGE_COUNT } from '@features/conversation/consts/range-start.consts';
import { skeletonOwner } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { countMatches } from '@shared/atoms/highlight/highlight.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { SkeletonMessagesComponent } from '@shared/molecules/skeletons/skeleton-messages.component';
import { DeepLinkComponent } from '@features/conversation/molecules/deep-link/deep-link.component';
import { SmartSummaryNavigationPillComponent } from '@features/smart-summary/organisms/smart-summary/smart-summary-pill.component';
import { DatePickerComponent } from '@features/layout/molecules/date-picker/date-picker.component';
import { MessageComponent } from './message.component';
import { Chat, DateRange } from '@core/types/chat.types';
import { SearchHit } from '@core/types/search.types';
import { sliceHits } from '@core/domain/search.util';
import { SKELETON_MILLISECONDS } from '@core/consts/skeleton-clock.consts';
import { Block } from '@features/conversation/types/conversation.types';

/** scroll a child to the centre of its scroller WITHOUT scrollIntoView */
export function scrollToElement(
  scroller: HTMLElement | null | undefined,
  element: HTMLElement | null | undefined,
  { center = true, flash = false } = {},
): void {
  if (!scroller || !element) {
    return;
  }
  const scrollerRect = scroller.getBoundingClientRect(),
    elementRect = element.getBoundingClientRect();
  const target =
    scroller.scrollTop +
    (elementRect.top - scrollerRect.top) -
    (center ? scrollerRect.height / 2 - elementRect.height / 2 : 80);
  scroller.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  if (flash) {
    element.classList.remove('flash');
    void element.offsetWidth;
    element.classList.add('flash');
  }
}

/** The reader is at the end of the chat when at most this much is below the view. */
const AT_END_PIXELS = 120;

/** Organism · conversation pane: header, in-chat search, translation, lazy history, complex-search / smart-summary navigators, deep link */
@Component({
  selector: 'app-conversation',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    SkeletonNoteComponent,
    PersonNameComponent,
    SkeletonMessagesComponent,
    DeepLinkComponent,
    SmartSummaryNavigationPillComponent,
    MessageComponent,
    DatePickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './conversation.component.scss',
  templateUrl: './conversation.component.html',
})
export class ConversationComponent implements OnDestroy {
  private readonly _peopleStore = inject(PeopleStore);
  public readonly store = inject(AppStore);
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly messageContext = output<{ event: MouseEvent; message: any }>();
  public readonly $scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private _$translationRef = viewChild<ElementRef<HTMLElement>>('translationRef');
  public readonly messageElements: Record<string, HTMLElement> = {};
  public readonly translators = TRANSLATORS;

  public readonly $state = computed(() => this.store.$state());
  public readonly $translationOpen = signal(false);
  private readonly _messagesStore = inject(MessagesStore);
  private readonly _messageService = inject(MessageService);
  /** the open chat's id: `$chat` is a new object on every state change, so effects about switching chats read this */
  private readonly _$chatId = computed(() => this.$chat().id);
  public readonly $loading = computed(
    () =>
      skeletonOwner('conversation', this._$chatId(), SKELETON_MILLISECONDS.conversation) ||
      (this._messagesStore.isLoading(this._$chatId()) && !this.$chat().days.length),
  );

  /* ---- the chat loads a page at a time, in both directions ---- */
  public readonly $hasOlder = computed(() => this._messagesStore.hasOlder(this._$chatId()));
  public readonly $hasNewer = computed(() => this._messagesStore.hasNewer(this._$chatId()));
  public readonly $pageLoading = computed(() => this._messagesStore.isLoading(this._$chatId()));
  private readonly _$lastMessageId = computed(() => this.$chat().days.at(-1)?.msgs.at(-1)?.id);
  private _lastSeen: { chatId: string; lastId: string | undefined } | null = null;
  private _isBusy = false;
  private _landUntil = 0;
  public readonly $showFab = signal(false);
  public readonly earlierStep = RANGE_WIDEN_MESSAGE_COUNT;
  /** how many of the messages before the date range the reader chose to see in this chat; the rest stay hidden */
  private readonly _$shownBefore = signal(0);
  /** the date range's first day; a computed, so that only a change of it (not of other state) is seen */
  private readonly _$rangeFrom = computed(() => this.$state().range.from);
  /** "show earlier messages" is loading them */
  public readonly $isLoadingEarlier = signal(false);
  /** the date picker opened from "change the range" at the range start */
  public readonly $isRangePickerOpen = signal(false);

  private _searchStore = inject(SearchStore);
  /** find in this chat (`chatSearch`): the text as typed */
  public readonly $chatSearchText = computed(() => {
    const query = this._searchStore.searchMapper().chatSearch.query;
    return query && query.chatId === this._$chatId() ? query.text : '';
  });
  public readonly $searchTerm = computed(() => (this.$state().chatSearchOpen ? this.$chatSearchText().trim() : ''));
  /** the messages the server matched; only they count as matches (highlighting still marks each occurrence) */
  private _$chatSearchHitIds = computed(() => new Set(this._searchStore.searchMapper().chatSearch.ids.map(String)));
  public setChatSearch(text: string): void {
    this.store.setChatSearch(text);
  }
  private _countMatches = (message: any, query: string) => {
    if (!query) {
      return 0;
    }
    const isServerHit = this._$chatSearchHitIds().has(message.id);
    if (!message.fileContent) {
      attachContent(message);
    }
    if (!message.voiceTranscript) {
      attachTranscript(message, this.$chat());
    }
    /* TEMPORARY: transcripts, file text and stickers are generated in the browser, so only it can match them */
    const generatedCount =
      countMatches(message.voiceTranscriptText, query) +
      countMatches(message.fileContent && message.fileContent.text, query) +
      countMatches(message.stickerText, query);
    return isServerHit ? Math.max(1, countMatches(message.text, query) + generatedCount) : generatedCount;
  };
  public readonly $model = computed(() => {
    const chat = this.$chat(),
      searchTerm = this.$searchTerm();
    const blocks: Block[] = [],
      matches: { msgId: string; unloaded?: boolean }[] = [];
    const counter = { base: 0 };
    const push = (message: any) => {
      const count = this._countMatches(message, searchTerm);
      const item = { message, base: counter.base };
      counter.base += count;
      matches.push(...Array.from({ length: count }, () => ({ msgId: message.id })));
      return item;
    };
    /* the server's hits outside the loaded pages count too; stepping onto one loads the messages around it */
    const unloaded = this._unloadedHits(chat, searchTerm);
    const countUnloaded = ({ message }: SearchHit) => {
      const count = this._countMatches(message, searchTerm);
      counter.base += count;
      matches.push(...Array.from({ length: count }, () => ({ msgId: message.id, unloaded: true })));
    };
    /* messages before the date range are hidden, except the newest `_$shownBefore` of them */
    const from = this._$rangeFrom();
    const beforeIds = from
      ? chat.days.filter((chatDay) => chatDay.iso < from).flatMap((chatDay) => chatDay.msgs.map(({ id }) => id))
      : [];
    const hiddenCount = Math.max(0, beforeIds.length - this._$shownBefore());
    const hiddenIds = new Set(beforeIds.slice(0, hiddenCount));
    unloaded.older.forEach(countUnloaded);
    chat.days.forEach((chatDay) => {
      const shown = chatDay.msgs.filter((message) => !hiddenIds.has(message.id));
      if (shown.length) {
        blocks.push({ date: chatDay.date, iso: chatDay.iso, messages: shown.map(push) });
      }
    });
    unloaded.newer.forEach(countUnloaded);
    return { blocks, matches, beforeIds, hiddenCount };
  });
  /** The chat search's hits that are not on screen yet, oldest first, split around the loaded messages. */
  private _unloadedHits(chat: Chat, searchTerm: string): { older: SearchHit[]; newer: SearchHit[] } {
    if (!searchTerm) {
      return { older: [], newer: [] };
    }
    const loadedIds = new Set(chat.days.flatMap((chatDay) => chatDay.msgs.map((message) => message.id)));
    const [firstDay] = chat.days;
    const start = firstDay ? firstDay.iso + firstDay.msgs[0].t : '';
    const hits = sliceHits(this._searchStore.searchMapper().chatSearch)
      .filter((hit) => !loadedIds.has(hit.id))
      .reverse();
    const isOlder = (hit: SearchHit) => hit.day.iso + hit.message.t <= start;
    return { older: hits.filter(isOlder), newer: hits.filter((hit) => !isOlder(hit)) };
  }
  /** A message before the date range is loaded: the range's first message is too, and older pages load on request. */
  public readonly $isRangeStartLoaded = computed(() => this.$model().beforeIds.length > 0);
  /**
   * The shown day the date range starts on: once a message before it is loaded, or the chat's first message is (the
   * chat starts inside the range); -1 while the start is not loaded.
   */
  public readonly $rangeStartIndex = computed(() => {
    const from = this._$rangeFrom();
    const isStartKnown = this.$isRangeStartLoaded() || !this.$hasOlder();
    return from && isStartKnown ? this.$model().blocks.findIndex((block) => block.iso >= from) : -1;
  });
  /** There are messages before the range that are not shown yet (hidden, or not loaded). */
  public readonly $hasEarlier = computed(
    () => this.$isRangeStartLoaded() && (this.$model().hiddenCount > 0 || this.$hasOlder()),
  );
  public readonly $totalMatches = computed(() => this.$model().matches.length);
  public readonly $activeMatchIndex = signal(0);
  private _navigationKey = '';

  /* ---- per-message translation: what's on screen, then more as you scroll ---- */
  private _translationDone = new Set<string>();
  private _translationPending = new Set<string>();
  public readonly $translationTick = signal(0);
  private _translationInterval: any = 0;
  private _$messageById = computed(() => {
    const map: Record<string, any> = {};
    this.$model().blocks.forEach((block) =>
      block.messages.forEach(({ message: message }) => {
        map[message.id] = message;
      }),
    );
    return map;
  });
  public translationStatus(id: string): 'idle' | 'loading' | 'done' {
    this.$translationTick();
    return this._translationDone.has(id) ? 'done' : this._translationPending.has(id) ? 'loading' : 'idle';
  }

  /* ---- complex-search matches inside this chat ---- */
  /** the active complex / general search's loaded matches in this chat, after the applied filters */
  public readonly $complexSearchRows = computed(() => {
    const ranQuery = this.store.$complexSearchRun(),
      appliedState = this.store.$appliedState(),
      chatId = this._$chatId();
    if (!ranQuery) {
      return [];
    }
    return applyFacets(
      ranQuery.results,
      appliedState.complexSearchFilters,
      appliedState.complexSearchModes,
      ranQuery.terms || [],
    ).filter((matchRecord) => matchRecord.chat.id === chatId);
  });
  /** the active complex / general search is loading its first page */
  public readonly $complexSearchLoading = computed(() => {
    const type = this._searchStore.activeResultsType();
    const slice = type ? this._searchStore.searchMapper()[type] : null;
    return !!slice && slice.callState === 'loading' && slice.ids.length === 0;
  });
  public readonly $complexSearchTerms = computed(() =>
    !this.$searchTerm() && this.store.$complexSearchRun() ? this.store.$complexSearchRun()!.terms : [],
  );
  public readonly $complexSearchIndex = signal(0);
  public readonly $pillOff = signal(false);
  public readonly $smartSummaryNavigation = computed(() => {
    const summaryNavigation = this.$state().smartSummaryNavigation;
    return summaryNavigation && summaryNavigation.chatId === this._$chatId() ? summaryNavigation : null;
  });
  public readonly $smartSummaryIds = computed(
    () => new Set(this.$smartSummaryNavigation() ? this.$smartSummaryNavigation()!.items.map((item) => item.id) : []),
  );
  public readonly $complexSearchShow = computed(
    () =>
      this.$complexSearchRows().length > 0 &&
      !this.$pillOff() &&
      !this.$searchTerm() &&
      !this.$smartSummaryNavigation(),
  );
  public readonly $complexSearchHit = computed(() =>
    this.$complexSearchShow()
      ? hitTerms(
          this.$complexSearchRows()[this.$complexSearchIndex()] || this.$complexSearchRows()[0],
          this.store.$complexSearchRun()!.terms,
        )
      : [],
  );
  private _smartSummaryDone: any = null;

  /* ---- header ---- */
  public readonly $onlineNames = computed(() =>
    this.$chat()
      .online.map((id) => (this._peopleStore.person(id) as any)?.name.split(' ')[0])
      .filter(Boolean),
  );
  public readonly $subtitleText = computed(() => {
    const chat = this.$chat(),
      on = this.$onlineNames();
    return chat.type === 'group'
      ? `${chat.participants.length} משתתפים${on.length ? ` · ${on.length} מחוברים כעת` : ''}`
      : chat.online.length
        ? 'מחובר/ת כעת'
        : chat.app.name;
  });
  public readonly $peerId = computed(() => Nickname.dmPeer(this.$chat()));
  public peerText(): string {
    Nickname.version();
    const peerId = this.$peerId()!;
    return (
      (nicknameOn(peerId) && Nickname.show ? (this._peopleStore.person(peerId) as any).baseName : null) ||
      this.$chat().title
    );
  }

  constructor() {
    // another chat or range: the messages before the range are hidden again
    effect(() => {
      this._$chatId();
      this._$rangeFrom();
      untracked(() => this._$shownBefore.set(0));
    });
    // a message to go to (deep link, alert, result) that is before the range is shown, with the ones after it
    effect(() => {
      const { pendingScroll, markedMessageId } = this.$state(),
        { beforeIds } = this.$model();
      const position = Math.max(beforeIds.indexOf(pendingScroll ?? ''), beforeIds.indexOf(markedMessageId ?? ''));
      if (position >= 0 && untracked(() => this._$shownBefore()) < beforeIds.length - position) {
        this._$shownBefore.set(beforeIds.length - position);
      }
    });
    // chat switch: reset the loaded window + translation, land at the bottom
    effect(() => {
      this._$chatId();
      untracked(() => {
        this._isBusy = false;
        this._resetTranslation();
        requestAnimationFrame(() => {
          const element = this.$scroller()?.nativeElement;
          if (element && !this.$state().pendingScroll) {
            element.scrollTop = element.scrollHeight;
          }
        });
      });
    });
    effect(() => {
      this.$state().translationTimerId;
      untracked(() => this._resetTranslation());
    });
    effect(() => {
      this.$searchTerm();
      this._$chatId();
      this._$chatSearchHitIds();
      untracked(() => this.$activeMatchIndex.set(Math.max(0, this.$model().matches.length - 1)));
    });
    // navigate in-chat search matches
    effect(() => {
      const current = this.$activeMatchIndex(),
        searchTerm = this.$searchTerm(),
        total = this.$totalMatches();
      if (!searchTerm || !total) {
        return;
      }
      const key = this._$chatId() + '\u0000' + searchTerm,
        isFresh = this._navigationKey !== key;
      this._navigationKey = key;
      if (isFresh) {
        return;
      } // query just changed — wait for the curMatch reset
      untracked(() =>
        requestAnimationFrame(() => {
          const scroller = this.$scroller()?.nativeElement,
            target = scroller?.querySelector(`[data-highlight-index="${current}"]`);
          if (target) {
            scrollToElement(scroller, target.closest('.message-row') as HTMLElement, { center: true });
          } else if (this.$model().matches[current]) {
            this.store.dispatch({ type: 'SET', pendingScroll: this.$model().matches[current].msgId });
          }
        }),
      );
    });
    // scroll to a message on demand (deep link / result click)
    const scrollTimers: { pending: any[] } = { pending: [] };
    effect(() => {
      const id = this.$state().pendingScroll,
        isLoading = this.$loading();
      this._$chatId();
      scrollTimers.pending.forEach(clearTimeout);
      scrollTimers.pending = [];
      if (!id || isLoading) {
        return;
      }
      const timers = scrollTimers.pending;
      untracked(() => timers.push(setTimeout(() => this._landOn(id, timers), 60)));
    });
    // once the skeleton clears, land at the bottom of the real messages
    effect(() => {
      if (this.$loading()) {
        return;
      }
      untracked(() =>
        requestAnimationFrame(() => {
          const element = this.$scroller()?.nativeElement;
          if (element && !this.$state().pendingScroll) {
            element.scrollTop = element.scrollHeight;
          }
        }),
      );
    });
    // a message that arrives while the end is in view keeps the end in view (this runs before it is rendered)
    effect(() => {
      const chatId = this._$chatId(),
        lastId = this._$lastMessageId(),
        previous = this._lastSeen;
      this._lastSeen = { chatId, lastId };
      const element = untracked(() => this.$scroller())?.nativeElement;
      if (!element || this._isBusy || !previous?.lastId || previous.chatId !== chatId || previous.lastId === lastId) {
        return;
      }
      if (element.scrollHeight - element.scrollTop - element.clientHeight < AT_END_PIXELS) {
        requestAnimationFrame(() => element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' }));
      }
    });
    // translation scanning while on
    effect(() => {
      const isOn = this.$state().translationOn;
      this._$chatId();
      clearInterval(this._translationInterval);
      if (!isOn) {
        return;
      }
      untracked(() => {
        this._scanVisible();
        this._translationInterval = setInterval(() => this._scanVisible(), 300);
      });
    });
    // complex-search matches for this chat: start at the marked message
    effect(() => {
      this.$complexSearchRows();
      untracked(() => {
        const index = this.$complexSearchRows().findIndex(
          (matchRecord) => matchRecord.message.id === this.$state().markedMessageId,
        );
        this.$complexSearchIndex.set(index < 0 ? 0 : index);
        this.$pillOff.set(false);
      });
    });
    // smart-summary navigator: centre the current source message
    effect(() => {
      const navigation = this.$smartSummaryNavigation(),
        isLoading = this.$loading(),
        pendingScroll = this.$state().pendingScroll;
      if (!navigation || isLoading || pendingScroll) {
        return;
      }
      untracked(() =>
        requestAnimationFrame(() => {
          const id = navigation.items[navigation.index].id,
            target = this.messageElements[id];
          if (this._smartSummaryDone === navigation.tick) {
            return;
          }
          this._smartSummaryDone = navigation.tick;
          if (target) {
            const scroller = this.$scroller()!.nativeElement,
              scrollerRect = scroller.getBoundingClientRect(),
              targetRect = target.getBoundingClientRect();
            if (Math.abs(targetRect.top + targetRect.height / 2 - (scrollerRect.top + scrollerRect.height / 2)) < 40) {
              return;
            }
            this._landUntil = 0;
            scrollToElement(scroller, target, { center: true, flash: true });
          } else {
            this.store.dispatch({ type: 'SET', pendingScroll: id });
          }
        }),
      );
    });
  }

  private _landOn(id: string, timers: any[]): void {
    const land = (fallback: HTMLElement) => {
      this._landUntil = Date.now() + 1200;
      const listId = this._landUntil;
      const center = () => {
        const scroller = this.$scroller()?.nativeElement,
          target = this.messageElements[id] || fallback;
        if (!scroller || !target || !target.isConnected) {
          return;
        }
        const scrollerRect = scroller.getBoundingClientRect(),
          targetRect = target.getBoundingClientRect();
        scroller.scrollTop = Math.max(
          0,
          scroller.scrollTop + (targetRect.top - scrollerRect.top) - (scrollerRect.height / 2 - targetRect.height / 2),
        );
      };
      center();
      [80, 250, 600, 1000].forEach((delay) =>
        setTimeout(() => {
          if (this._landUntil === listId && Date.now() < listId + 50) {
            center();
          }
        }, delay),
      );
      setTimeout(() => {
        const target = this.messageElements[id] || fallback;
        if (target) {
          target.classList.remove('flash');
          void target.offsetWidth;
          target.classList.add('flash');
        }
      }, 120);
    };
    const messageElement = this.messageElements[id];
    if (messageElement && messageElement.isConnected) {
      land(messageElement);
      this.store.dispatch({ type: 'SET', pendingScroll: null });
      return;
    }
    /* the app store loads the messages around it (which restarts this); still missing means it is gone: show the newest */
    this.store.dispatch({ type: 'SET', pendingScroll: null, markedMessageId: null, deepLinkMessageId: null });
  }

  /** The page before the first message; the reading position stays. */
  public async loadOlder(): Promise<void> {
    if (this._isBusy || Date.now() < this._landUntil || !this.$hasOlder() || this.$isRangeStartLoaded()) {
      return;
    }
    this._isBusy = true;
    await this._messagesStore.loadOlder(this._$chatId());
    const scroller = this.$scroller()?.nativeElement,
      previousHeight = scroller?.scrollHeight ?? 0,
      previousTop = scroller?.scrollTop ?? 0;
    requestAnimationFrame(() => {
      const element = this.$scroller()?.nativeElement;
      if (element) {
        element.scrollTop = previousTop + (element.scrollHeight - previousHeight);
      }
      this._isBusy = false;
    });
  }
  /** The page after the last message, when the chat was opened on an older one. */
  public async loadNewer(): Promise<void> {
    if (this._isBusy || Date.now() < this._landUntil || !this.$hasNewer()) {
      return;
    }
    this._isBusy = true;
    await this._messagesStore.loadNewer(this._$chatId());
    requestAnimationFrame(() => (this._isBusy = false));
  }
  /** To the first message of the date range (loading the messages around it); to the first loaded one without a range. */
  public async jumpToRangeStart(): Promise<void> {
    const scroller = this.$scroller()?.nativeElement,
      range = this.$state().range,
      marker = scroller?.querySelector<HTMLElement>('.range-start');
    if (marker) {
      scrollToElement(scroller, marker, { center: true });
      return;
    }
    const first = range.from
      ? await firstValueFrom(this._messageService.firstInRange(this._$chatId(), range)).catch(() => null)
      : null;
    if (!first) {
      scroller?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    this.store.dispatch({ type: 'SET', pendingScroll: first.id });
  }
  /** Shows `RANGE_WIDEN_MESSAGE_COUNT` more of the messages before the date range, loading them when needed. */
  public async showEarlier(): Promise<void> {
    const chatId = this._$chatId();
    if (this.$isLoadingEarlier() || this._isBusy) {
      return;
    }
    this._isBusy = true;
    this.$isLoadingEarlier.set(true);
    if (this.$model().hiddenCount < RANGE_WIDEN_MESSAGE_COUNT && this._messagesStore.hasOlder(chatId)) {
      await this._messagesStore.loadOlder(chatId);
    }
    this.$isLoadingEarlier.set(false);
    if (this._$chatId() !== chatId) {
      this._isBusy = false;
      return;
    }
    /* the loaded messages are still hidden: measure now, show them, and keep the reading position */
    const scroller = this.$scroller()?.nativeElement,
      previousHeight = scroller?.scrollHeight ?? 0,
      previousTop = scroller?.scrollTop ?? 0;
    this._$shownBefore.update((count) => count + RANGE_WIDEN_MESSAGE_COUNT);
    requestAnimationFrame(() => {
      const element = this.$scroller()?.nativeElement;
      if (element) {
        element.scrollTop = previousTop + (element.scrollHeight - previousHeight);
      }
      this._isBusy = false;
    });
  }
  /** The range picked in the chat's own date picker. */
  public applyRange(range: DateRange): void {
    this.$isRangePickerOpen.set(false);
    this.store.dispatch({ type: 'SET_RANGE', range });
  }

  private _resetTranslation(): void {
    this._translationDone = new Set();
    this._translationPending = new Set();
    this.$translationTick.update((tick) => tick + 1);
  }
  private _requestTranslation(ids: string[]): void {
    const map = this._$messageById();
    const want = ids.filter((id) => {
      const message = map[id];
      if (
        !message ||
        !(
          message.text ||
          message.voiceTranscript ||
          message.location ||
          message.poll ||
          (message.attach && nameTranslation(message.attach.name))
        )
      ) {
        return false;
      }
      return !this._translationDone.has(id) && !this._translationPending.has(id);
    });
    if (!want.length) {
      return;
    }
    want.forEach((id) => this._translationPending.add(id));
    this.$translationTick.update((tick) => tick + 1);
    const done = this._translationDone,
      pending = this._translationPending;
    setTimeout(
      () => {
        want.forEach((id) => {
          pending.delete(id);
          done.add(id);
        });
        this.$translationTick.update((tick) => tick + 1);
      },
      560 + Math.round(Math.random() * 320),
    );
  }
  private _scanVisible(): void {
    const scroller = this.$scroller()?.nativeElement;
    if (!scroller) {
      return;
    }
    const scrollerRect = scroller.getBoundingClientRect(),
      ids: string[] = [];
    Object.entries(this.messageElements).forEach(([id, element]) => {
      if (!element || !element.isConnected) {
        return;
      }
      const targetRect = element.getBoundingClientRect();
      if (
        scrollerRect.height < 40 ||
        (targetRect.bottom > scrollerRect.top - 80 && targetRect.top < scrollerRect.bottom + 80)
      ) {
        ids.push(id);
      }
    });
    this._requestTranslation(ids);
  }
  public pickTranslation(timerId: string | null): void {
    this.$translationOpen.set(false);
    if (!timerId) {
      this.store.dispatch({ type: 'SET', translationOn: false, translationTimerId: null });
      return;
    }
    this._resetTranslation();
    this.store.dispatch({ type: 'SET', translationOn: true, translationTimerId: timerId });
  }
  @HostListener('window:mousedown', ['$event']) public down(event: MouseEvent): void {
    const element = this._$translationRef()?.nativeElement;
    if (element && !element.contains(event.target as Node)) {
      this.$translationOpen.set(false);
    }
  }

  public onScroll(): void {
    const scroller = this.$scroller()?.nativeElement;
    if (!scroller) {
      return;
    }
    const center = scroller.getBoundingClientRect().top + scroller.clientHeight / 2;
    const { id: best } = Object.entries(this.messageElements).reduce<{ id: string | null; distance: number }>(
      (closest, [id, element]) => {
        if (!element || !element.isConnected) {
          return closest;
        }
        const rect = element.getBoundingClientRect();
        const distance = Math.abs(rect.top + rect.height / 2 - center);
        return distance < closest.distance ? { id, distance } : closest;
      },
      { id: null, distance: Infinity },
    );
    if (best && best !== this.$state().deepLinkMessageId) {
      this.store.dispatch({ type: 'SET', deepLinkMessageId: best });
    }
    this.$showFab.set(scroller.scrollTop > 240);
    if (scroller.scrollTop < Math.max(900, scroller.clientHeight * 1.5) && !this.$loading()) {
      void this.loadOlder();
    }
    const distanceToEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    if (distanceToEnd < scroller.clientHeight && !this.$loading()) {
      void this.loadNewer();
    }
    if (this.$state().translationOn) {
      this._scanVisible();
    }
  }
  public stopLand(): void {
    this._landUntil = 0;
  }

  public searchKey(event: KeyboardEvent): void {
    const total = this.$totalMatches();
    if (event.key === 'Enter') {
      this.$activeMatchIndex.update((current) =>
        total ? (event.shiftKey ? (current - 1 + total) % total : (current + 1) % total) : 0,
      );
    }
    if (event.key === 'Escape') {
      this.store.dispatch({ type: 'TOGGLE_CHAT_SEARCH' });
    }
  }
  public stepMatch(delta: number): void {
    const total = this.$totalMatches();
    if (total) {
      this.$activeMatchIndex.update((current) => (current + delta + total) % total);
    }
  }
  public complexSearchGo(delta: number): void {
    const rows = this.$complexSearchRows();
    if (!rows.length) {
      return;
    }
    this.$complexSearchIndex.update((index) => (index + delta + rows.length) % rows.length);
    if (this.$pillOff() || this.$searchTerm()) {
      return;
    }
    const matchRecord = rows[this.$complexSearchIndex()];
    if (!matchRecord) {
      return;
    }
    const element = this.messageElements[matchRecord.message.id];
    if (element) {
      scrollToElement(this.$scroller()?.nativeElement, element, { center: true, flash: true });
    } else {
      this.store.dispatch({ type: 'SET', pendingScroll: matchRecord.message.id });
    }
  }
  public jumpTo(id: string): void {
    const element = this.messageElements[id];
    if (element) {
      scrollToElement(this.$scroller()?.nativeElement, element, { center: true, flash: true });
    }
  }
  public smartSummaryCategory(id: string): string | null {
    const summaryNavigation = this.$smartSummaryNavigation();
    return summaryNavigation
      ? summaryNavigation.items[summaryNavigation.index].id === id
        ? 'current'
        : this.$smartSummaryIds().has(id)
          ? 'reference'
          : null
      : null;
  }
  public openAttachment(message: any, attachment: any): void {
    this.store.dispatch({
      type: 'OPEN_VIEWER',
      chatId: this._$chatId(),
      fileId: message.id + '-f',
      attachment: { ...attachment, msgId: message.id, sender: message.sender, time: message.t },
    });
  }
  public termIndex(word: string): number {
    return this.store.$complexSearchRun()!.terms.indexOf(word) % 6;
  }
  public ngOnDestroy(): void {
    clearInterval(this._translationInterval);
  }
}
