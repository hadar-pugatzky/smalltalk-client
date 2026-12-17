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
import { corpus } from '@core/data/corpus.db';
import { Nickname, nicknameOn } from '@core/domain/nickname.util';
import { nameTranslation } from '@core/domain/name-translate.util';
import { hitTerms } from '@core/domain/query.engine';
import { attachContent, attachTranscript } from '@core/domain/file-content.util';
import { buildHistory, loadedAttachment, makeOlderDay } from '@core/domain/history.util';
import { SearchStore } from '@core/state/search.store';
import { applyFacets } from '@core/domain/facets.util';
import { AppStore } from '@core/state/app.store';
import { skeletonOwner } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { countMatches } from '@shared/atoms/highlight/highlight.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { SkeletonMessagesComponent } from '@shared/molecules/skeletons/skeleton-messages.component';
import { DeepLinkComponent } from '@features/conversation/molecules/deep-link/deep-link.component';
import { SmartSummaryNavigationPillComponent } from '@features/smart-summary/organisms/smart-summary/smart-summary-pill.component';
import { MessageComponent } from './message.component';
import { Chat } from '@core/types/chat.types';
import { HISTORY_BATCH } from '@core/consts/history.consts';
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
  public readonly corpus = corpus;
  public readonly translators = TRANSLATORS;
  public readonly HISTORY_BATCH = HISTORY_BATCH;

  public readonly $state = computed(() => this.store.$state());
  public readonly $translationOpen = signal(false);
  public readonly $olderDays = signal(0);
  public readonly $remaining = signal({ up: 47, down: 12 });
  public readonly $loading = computed(() =>
    skeletonOwner('conversation', this.$chat().id, SKELETON_MILLISECONDS.conversation),
  );

  /* ---- upward infinite scroll over the current date range ---- */
  public readonly $historyPool = computed(() => {
    const chat = this.$chat();
    return untracked(() => buildHistory(chat, 380));
  });
  public readonly $historyLoaded = signal(HISTORY_BATCH);
  public readonly $historyBusy = signal(false);
  public readonly $jumping = signal<false | true | 'top'>(false);
  private _isBusy = false;
  private _landUntil = 0;
  public readonly $historyLeft = computed(() => this.$historyPool().length - this.$historyLoaded());
  public readonly $showFab = signal(false);

  private _searchStore = inject(SearchStore);
  /** find in this chat (`chatSearch`): the text as typed */
  public readonly $chatSearchText = computed(() => {
    const query = this._searchStore.searchMapper().chatSearch.query;
    return query && query.chatId === this.$chat().id ? query.text : '';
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
      searchTerm = this.$searchTerm(),
      older = this.$olderDays(),
      pool = this.$historyPool(),
      loaded = this.$historyLoaded();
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
    /* older days count down: older, older-1 … 1 */
    Array.from({ length: older }, (_, offset) => older - offset).forEach((daysBack) => {
      const olderDay = makeOlderDay(chat, daysBack);
      blocks.push({ date: olderDay.date, messages: olderDay.msgs.map(push) });
    });
    // unloaded history in range: count its matches (totals cover the whole range) but don't render it
    pool.slice(0, pool.length - loaded).forEach(({ message }) => {
      const count = this._countMatches(message, searchTerm);
      counter.base += count;
      matches.push(...Array.from({ length: count }, () => ({ msgId: message.id, unloaded: true })));
    });
    pool.slice(pool.length - loaded).forEach(({ message, day }) => {
      const last = blocks[blocks.length - 1];
      if (last && last.date === day) {
        last.messages.push(push(message));
      } else {
        blocks.push({ date: day, messages: [push(message)] });
      }
    });
    chat.days.forEach((chatDay) => blocks.push({ date: chatDay.date, messages: chatDay.msgs.map(push) }));
    return { blocks, matches };
  });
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
      chatId = this.$chat().id;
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
    return summaryNavigation && summaryNavigation.chatId === this.$chat().id ? summaryNavigation : null;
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
    // chat switch: reset the loaded window + translation, land at the bottom
    effect(() => {
      this.$chat().id;
      untracked(() => {
        this.$historyLoaded.set(HISTORY_BATCH);
        this._isBusy = false;
        this.$historyBusy.set(false);
        this.$olderDays.set(0);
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
    // attachments of what's rendered (details-pane gallery / viewer)
    effect(() => {
      const attachment: any[] = [];
      this.$model().blocks.forEach((block) =>
        block.messages.forEach(({ message: message }) => {
          if (message.attach) {
            attachment.push({
              id: message.id + '-f',
              msgId: message.id,
              ...message.attach,
              sender: message.sender,
              time: message.t,
              day: block.date,
            });
          }
        }),
      );
      loadedAttachment.set({ chatId: this.$chat().id, items: attachment });
    });
    effect(() => {
      this.$searchTerm();
      this.$chat().id;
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
      const key = this.$chat().id + '\u0000' + searchTerm,
        isFresh = this._navigationKey !== key;
      this._navigationKey = key;
      if (isFresh) {
        return;
      } // query just changed — wait for the curMatch reset
      untracked(() =>
        requestAnimationFrame(() => {
          const scroller = this.$scroller()?.nativeElement,
            target = scroller?.querySelector(`[data-hlidx="${current}"]`);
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
      this.$chat().id;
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
    // translation scanning while on
    effect(() => {
      const isOn = this.$state().translationOn;
      this.$chat().id;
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
    // not in the loaded window — pull in the history around it, then land on it
    const pool = this.$historyPool(),
      index = pool.findIndex((entry) => entry.message.id === id);
    if (index < 0) {
      this.store.dispatch({ type: 'SET', pendingScroll: null });
      return;
    }
    const need = Math.min(pool.length, pool.length - index + Math.floor(HISTORY_BATCH / 2));
    this._isBusy = true;
    this.$jumping.set(true);
    timers.push(
      setTimeout(() => {
        this.$historyLoaded.set(Math.max(this.$historyLoaded(), need));
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const secondElement = this.messageElements[id];
            if (secondElement) {
              land(secondElement);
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
    const pool = this.$historyPool();
    if (this._isBusy || Date.now() < this._landUntil || this.$historyLoaded() >= pool.length) {
      return;
    }
    this._isBusy = true;
    this.$historyBusy.set(true);
    setTimeout(() => {
      const scroller = this.$scroller()?.nativeElement,
        previousHeight = scroller ? scroller.scrollHeight : 0,
        previousTop = scroller ? scroller.scrollTop : 0;
      this.$historyLoaded.set(Math.min(pool.length, this.$historyLoaded() + (batch || HISTORY_BATCH)));
      requestAnimationFrame(() => {
        const element = this.$scroller()?.nativeElement;
        if (element) {
          element.scrollTop = previousTop + (element.scrollHeight - previousHeight);
        } // keep the reading position
        this._isBusy = false;
        this.$historyBusy.set(false);
      });
    }, 420);
  }
  public jumpToRangeTop(): void {
    const scroller = this.$scroller()?.nativeElement,
      pool = this.$historyPool();
    if (this.$historyLoaded() < pool.length) {
      this._isBusy = true;
      this.$jumping.set('top');
      setTimeout(() => {
        this.$historyLoaded.set(pool.length);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const element = this.$scroller()?.nativeElement;
            if (element) {
              element.scrollTop = 0;
            }
            this._isBusy = false;
            this.$jumping.set(false);
          }),
        );
      }, 180);
    } else if (scroller) {
      if (scroller.scrollTop > scroller.clientHeight * 3) {
        scroller.scrollTop = scroller.clientHeight;
      }
      scroller.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
  public extendBack(): void {
    const scroller = this.$scroller()?.nativeElement,
      anchor = scroller ? { scrollHeight: scroller.scrollHeight, scrollTop: scroller.scrollTop } : null;
    this.$olderDays.update((count) => count + 1);
    this.$remaining.update((remaining) => ({ ...remaining, up: Math.max(0, remaining.up - 18) }));
    this.store.dispatch({ type: 'TOAST', text: 'הטווח הורחב בחודש אחורה · נטענו הודעות קודמות' });
    requestAnimationFrame(() => {
      const element = this.$scroller()?.nativeElement;
      if (element && anchor) {
        element.scrollTop = anchor.scrollTop + (element.scrollHeight - anchor.scrollHeight);
      }
    });
  }
  public extendForward(): void {
    this.store.dispatch({ type: 'TOAST', text: 'הטווח הורחב בחודש קדימה · נטענו הודעות נוספות' });
    this.$remaining.update((remaining) => ({ ...remaining, down: Math.max(0, remaining.down - 12) }));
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
      this.loadOlder();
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
        ? 'cur'
        : this.$smartSummaryIds().has(id)
          ? 'ref'
          : null
      : null;
  }
  public openAttachment(message: any, attachment: any): void {
    this.store.dispatch({
      type: 'OPEN_VIEWER',
      chatId: this.$chat().id,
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
