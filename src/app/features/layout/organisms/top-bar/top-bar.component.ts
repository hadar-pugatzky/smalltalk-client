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
  viewChild,
  untracked,
} from '@angular/core';
import { PeopleStore } from '@core/state/people.store';
import { AppsStore } from '@core/state/apps.store';
import { Capsules } from '@core/domain/capsules.util';
import {
  atContextAt,
  capsuleContextAt,
  capsuleGuardEdit,
  capsuleRanges,
  capsuleSnapSelection,
} from '@core/domain/capsule-text.util';
import { messageHaystack, findMatchText } from '@core/domain/file-content.util';
import {
  fieldContextAt,
  fieldSuggest,
  fieldValueContextAt,
  fieldValues,
  parseNaturalLanguage,
  personToken,
} from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { ChatsStore } from '@core/state/chats.store';
import { ScopeChatsStore } from '@core/state/scope-chats.store';
import { SearchPreviewStore } from '@core/state/search-preview.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { LogoGuideService } from '@core/services/logo-guide.service';
import { TourService } from '@core/services/tour.service';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { AppPickerComponent } from '@shared/molecules/app-picker/app-picker.component';
import { DatePickerComponent } from '@features/layout/molecules/date-picker/date-picker.component';
import { LinkPanelComponent } from '@features/layout/molecules/link-panel/link-panel.component';
import { SavedMenuComponent } from '@features/layout/molecules/saved-menu/saved-menu.component';
import { WordmarkComponent } from '@features/layout/atoms/wordmark/wordmark.component';
import { dateRangeLabel } from '@core/domain/date-range.util';
import { CapsuleMarkComponent } from '@shared/molecules/capsules/capsule-mark.component';
import { CapsuleSearch } from '@shared/molecules/capsules/capsules.util';
import { CapsuleSuggestComponent } from '@shared/molecules/capsules/capsule-suggest.component';
import { AtInfinite, AtVirtualListComponent } from '@shared/molecules/virtual-list/virtual-list.component';
import { GlobalSearchPanelComponent } from './global-search-panel.component';
import { NATURAL_LANGUAGE_FIELDS } from '@core/consts/query.consts';
import { GlobalSearchResult, Dropdown, SearchTokenPart } from '@features/layout/types/top-bar.types';

/** Organism · top bar: app scope, date range, natural-language global search (with #capsule / @person / :field: suggesters), saved searches, share link. */
@Component({
  selector: 'app-top-bar',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    AppStackComponent,
    AppPickerComponent,
    DatePickerComponent,
    LinkPanelComponent,
    SavedMenuComponent,
    WordmarkComponent,
    CapsuleSuggestComponent,
    CapsuleMarkComponent,
    AtVirtualListComponent,
    GlobalSearchPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './top-bar.component.scss',
  templateUrl: './top-bar.component.html',
})
export class TopBarComponent implements OnDestroy {
  private readonly _peopleStore = inject(PeopleStore);
  private readonly _appsStore = inject(AppsStore);
  public readonly store = inject(AppStore);
  public readonly savedSearchesStore = inject(SavedSearchesStore);
  public readonly logoGuide = inject(LogoGuideService);
  private _tour = inject(TourService);
  public readonly fields = NATURAL_LANGUAGE_FIELDS;

  public readonly $appRef = viewChild<ElementRef<HTMLElement>>('appRef');
  public readonly $dateRef = viewChild<ElementRef<HTMLElement>>('dateRef');
  public readonly $savedRef = viewChild<ElementRef<HTMLElement>>('savedRef');
  public readonly $linkRef = viewChild<ElementRef<HTMLElement>>('linkRef');
  private _$globalSearchRef = viewChild<ElementRef<HTMLElement>>('globalSearchRef');
  private _$globalSearchIn = viewChild<ElementRef<HTMLInputElement>>('globalSearchInput');
  private _$globalSearchMirror = viewChild<ElementRef<HTMLElement>>('globalSearchMirror');

  public readonly $dropdown = signal<Dropdown>(null);
  public readonly $globalSearchFocus = signal(false);
  public readonly $keyboard = signal(-1);
  public readonly $caret = signal(0);
  public readonly $capsuleActive = signal(0);
  public readonly $capsuleOff = signal(false);
  private _previousCaret = 0;

  public readonly $state = computed(() => this.store.$state());
  public readonly $noApp = computed(() => this.$state().appId === 'none');
  public readonly $globalSearchTerm = computed(() => this.$state().globalSearch);
  public readonly $globalSearchChats = inject(ScopeChatsStore).chats;
  private readonly _chatsStore = inject(ChatsStore);
  private readonly _searchPreviewStore = inject(SearchPreviewStore);
  public readonly $currentApp = computed<any>(() => this._appsStore.appById(this.$state().appId));
  public readonly $appTitle = computed(() => {
    const app = this.$currentApp();
    return app?.multi ? app.ids.map((id: string) => this._appsStore.appById(id)?.name).join(' · ') : app?.name;
  });
  public readonly $appLabel = computed(() => {
    const app = this.$currentApp();
    return app?.multi ? app.ids.length + ' אפליקציות' : app?.name;
  });
  public readonly $rangeLabel = computed(() => dateRangeLabel(this.$state().range));

  /* ---- suggesters: #capsule → :field → :field:value → @person ---- */
  private _$inToken = computed(() =>
    capsuleRanges(this.$globalSearchTerm()).some((range) => this.$caret() > range.start && this.$caret() <= range.end),
  );
  public readonly $capsuleContext = computed(() =>
    this._$inToken() ? null : capsuleContextAt(this.$globalSearchTerm(), this.$caret()),
  );
  public readonly $fieldContext = computed(() =>
    this.$capsuleContext() ? null : fieldContextAt(this.$globalSearchTerm(), this.$caret()),
  );
  public readonly $fieldOn = computed(() => this.$globalSearchFocus() && !!this.$fieldContext() && !this.$capsuleOff());
  public readonly $fieldItems = computed(() => (this.$fieldOn() ? fieldSuggest(this.$fieldContext()!.query) : []));
  public readonly $fieldIndex = computed(() =>
    Math.min(this.$capsuleActive(), Math.max(0, this.$fieldItems().length - 1)),
  );
  public readonly $valueContext = computed(() =>
    this.$capsuleContext() || this.$fieldContext()
      ? null
      : fieldValueContextAt(this.$globalSearchTerm(), this.$caret()),
  );
  public readonly $valueItems = computed<any[]>(
    () =>
      (this.$globalSearchFocus() &&
        this.$valueContext() &&
        !this.$capsuleOff() &&
        fieldValues(this.$valueContext()!.fieldKey, this.$globalSearchChats(), this.$valueContext()!.query)) ||
      [],
  );
  public readonly $valueOn = computed(() => {
    const valueItems = this.$valueItems();
    return (
      valueItems.length > 0 &&
      !(valueItems.length === 1 && valueItems[0].value.replace(/\s+/g, '_') === this.$valueContext()!.query)
    );
  });
  public readonly $valueIndex = computed(() =>
    Math.min(this.$capsuleActive(), Math.max(0, this.$valueItems().length - 1)),
  );
  public readonly $atContext = computed(() =>
    this.$capsuleContext() || this.$fieldContext() || this.$valueContext() || this._$inToken()
      ? null
      : atContextAt(this.$globalSearchTerm(), this.$caret()),
  );
  public readonly $atOn = computed(() => this.$globalSearchFocus() && !!this.$atContext() && !this.$capsuleOff());
  public readonly $atAll = computed<any[]>(() => {
    if (!this.$atOn()) {
      return [];
    }
    const memberIds = new Set(this.$globalSearchChats().flatMap((chat) => chat.participants));
    const searchTerm = this.$atContext()!.query.replace(/_/g, ' ').trim().toLowerCase();
    return [...memberIds]
      .map((id) => this._peopleStore.person(id))
      .filter((person: any) => person && (!searchTerm || person.name.toLowerCase().includes(searchTerm)))
      .sort(
        (first: any, second: any) =>
          first.name.toLowerCase().indexOf(searchTerm) - second.name.toLowerCase().indexOf(searchTerm) ||
          first.name.localeCompare(second.name, 'he'),
      );
  });
  public readonly atInfinite = new AtInfinite<any>(
    () => this.$atAll(),
    () => this.$atOn() + '|' + (this.$atContext() ? this.$atContext()!.query : ''),
  );
  public readonly $atView = computed(() => ({
    items: this.atInfinite.$items(),
    total: this.atInfinite.$total(),
    loading: this.atInfinite.$loading(),
    more: this.atInfinite.$more(),
    loadMore: () => this.atInfinite.loadMore(),
  }));
  public readonly $atIndex = computed(() =>
    Math.min(this.$capsuleActive(), Math.max(0, this.atInfinite.$items().length - 1)),
  );
  public readonly $capsuleOn = computed(
    () => this.$globalSearchFocus() && !!this.$capsuleContext() && !this.$capsuleOff(),
  );
  private _capsuleSuggest = new CapsuleSearch(
    () => (this.$capsuleContext() ? this.$capsuleContext()!.query : ''),
    () => this.$capsuleOn(),
  );
  public readonly $capsuleItems = computed(() =>
    this.$capsuleOn() ? Capsules.cached(this.$capsuleContext()!.query) || this._capsuleSuggest.$state().items : [],
  );
  public readonly $capsuleLoading = computed(
    () => this._capsuleSuggest.$state().loading && !Capsules.cached(this.$capsuleContext()?.query || ''),
  );
  public readonly $capsuleIndex = computed(() =>
    Math.min(this.$capsuleActive(), Math.max(0, this.$capsuleItems().length - 1)),
  );

  /* ---- results ---- */
  public readonly $parsed = computed(() => parseNaturalLanguage(this.$globalSearchTerm()));
  public readonly $results = computed<GlobalSearchResult[]>(() => {
    if (!this.$globalSearchTerm().trim()) {
      return [];
    }
    const parsed = this.$parsed();
    return this._searchPreviewStore.hits().flatMap((hit): GlobalSearchResult[] => {
      const chat = this._chatsStore.chatById(hit.chatId);
      if (!chat) {
        return [];
      }
      const matchText = findMatchText(hit.message, parsed.positive, parsed.sources);
      return [
        {
          chat,
          message: hit.message,
          day: hit.day,
          sender: this._peopleStore.person(hit.message.sender),
          text: matchText.text,
          source: matchText.source,
        },
      ];
    });
  });
  public readonly $resultsLoading = this._searchPreviewStore.isLoading;
  public readonly $panelOn = computed(
    () =>
      !this.$capsuleOn() &&
      !this.$atOn() &&
      !this.$valueOn() &&
      !(this.$fieldOn() && this.$fieldItems().length) &&
      this.$globalSearchFocus() &&
      !!this.$globalSearchTerm().trim(),
  );

  private _onSelectionChange = () => {
    const input = this._$globalSearchIn()?.nativeElement;
    if (input && document.activeElement === input) {
      this.snapSelection(input);
    }
  };
  constructor() {
    /* what is typed is previewed from the server, while the box has the focus */
    effect(() => {
      const text = this.$globalSearchTerm().trim();
      const { appId, range } = this.$state();
      const isOn = this.$globalSearchFocus() && !!text && appId !== 'none';
      untracked(() => (isOn ? this._searchPreviewStore.typed(text, appId, range) : this._searchPreviewStore.clear()));
    });
    effect(() => this.logoGuide.$isPickerOpen.set(this.$dropdown() === 'app'));
    effect(() => {
      if (this.$state().complexSearchOpen && this.$dropdown() === 'saved') {
        this.$dropdown.set(null);
      }
    });
    effect(() => {
      this.$capsuleActive();
      queueMicrotask(() =>
        document.querySelectorAll('.capsule-suggest-item.on').forEach((element) => {
          const box = element.closest('.scroll');
          if (!box) {
            return;
          }
          const boxRect = box.getBoundingClientRect(),
            elementRect = element.getBoundingClientRect();
          if (elementRect.top < boxRect.top) {
            box.scrollTop -= boxRect.top - elementRect.top;
          } else if (elementRect.bottom > boxRect.bottom) {
            box.scrollTop += elementRect.bottom - boxRect.bottom;
          }
        }),
      );
    });
    document.addEventListener('selectionchange', this._onSelectionChange);
  }
  public ngOnDestroy(): void {
    document.removeEventListener('selectionchange', this._onSelectionChange);
    this.logoGuide.$isPickerOpen.set(false);
  }

  @HostListener('window:mousedown', ['$event']) public down(event: MouseEvent): void {
    if (
      this.$globalSearchFocus() &&
      this._$globalSearchRef() &&
      !this._$globalSearchRef()!.nativeElement.contains(event.target as Node)
    ) {
      this.$globalSearchFocus.set(false);
      this.$keyboard.set(-1);
    }
  }

  public toggleDropdown(dropdown: Dropdown): void {
    this.$dropdown.set(this.$dropdown() === dropdown ? null : dropdown);
  }
  public syncMirror = () => {
    const element = this._$globalSearchMirror()?.nativeElement,
      input = this._$globalSearchIn()?.nativeElement;
    if (element && input) {
      element.scrollLeft = input.scrollLeft;
    }
  };
  private _setGlobalSearch(value: string): void {
    this.store.dispatch({ type: 'SET', globalSearch: value });
  }
  private _placeCaret(position: number, focus = true): void {
    this.$caret.set(position);
    this.$capsuleActive.set(0);
    this.$keyboard.set(-1);
    requestAnimationFrame(() => {
      const input = this._$globalSearchIn()?.nativeElement;
      if (input) {
        if (focus) {
          input.focus();
        }
        input.setSelectionRange(position, position);
        this.syncMirror();
      }
    });
  }
  public snapSelection(input: HTMLInputElement): void {
    const rawStart = input.selectionStart || 0,
      rawEnd = input.selectionEnd || 0;
    const [start, end] = capsuleSnapSelection(input.value, rawStart, rawEnd, this._previousCaret);
    if (start !== rawStart || end !== rawEnd) {
      input.setSelectionRange(start, end);
    }
    this._previousCaret = end;
    this.$caret.set(end);
  }
  public trackCaret(event: Event): void {
    this.$caret.set((event.target as HTMLInputElement).selectionStart || 0);
  }
  private _insertToken(context: { start: number; end: number }, token: string): void {
    const text = this.$globalSearchTerm(),
      tail = text.slice(context.end);
    this._setGlobalSearch(text.slice(0, context.start) + token + (tail.startsWith(' ') ? '' : ' ') + tail);
    this._placeCaret(context.start + token.length + 1);
  }
  public pickField(field: string): void {
    const context = this.$fieldContext()!,
      text = this.$globalSearchTerm(),
      token = ':' + NATURAL_LANGUAGE_FIELDS[field].token + ':';
    this._setGlobalSearch(text.slice(0, context.start) + token + text.slice(context.end).replace(/^:/, ''));
    this._placeCaret(context.start + token.length);
  }
  public pickValue(option: any): void {
    this._insertToken(
      this.$valueContext()!,
      (option.tokenValue || option.value).replace(/[⁦-⁩]/g, '').trim().replace(/\s+/g, '_'),
    );
  }
  public pickAt(person: any): void {
    this._insertToken(this.$atContext()!, '@' + personToken(person));
  }
  public pickCapsule(capsule: any): void {
    this._insertToken(this.$capsuleContext()!, '#' + Capsules.tokenName(capsule));
  }

  /** no app chosen: there is nothing to search in yet, the logo says so */
  public onSearchPress(event: MouseEvent): void {
    if (this.$noApp()) {
      event.preventDefault();
      this.logoGuide.nudge(event.clientX);
    }
  }
  public onFocus(event: Event): void {
    this.$globalSearchFocus.set(true);
    this.$keyboard.set(-1);
    this.trackCaret(event);
  }
  public onInput(event: Event): void {
    const input = event.target as HTMLInputElement,
      previous = this.$globalSearchTerm(),
      guarded = capsuleGuardEdit(previous, input.value);
    this._setGlobalSearch(guarded.value);
    this.$keyboard.set(-1);
    this.$capsuleActive.set(0);
    this.$capsuleOff.set(false);
    if (guarded.caret != null) {
      const caret = guarded.caret;
      if (guarded.value === previous) {
        input.value = guarded.value;
      }
      this._previousCaret = caret;
      this.$caret.set(caret);
      requestAnimationFrame(() => {
        input.setSelectionRange(caret, caret);
        this.syncMirror();
      });
    } else {
      this.trackCaret(event);
      requestAnimationFrame(this.syncMirror);
    }
  }
  public onKeyUp(event: KeyboardEvent): void {
    if (!['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(event.key)) {
      this.trackCaret(event);
    }
  }
  private _capsuleDelete(event: KeyboardEvent): boolean {
    const input = event.target as HTMLInputElement,
      start = input.selectionStart,
      end = input.selectionEnd;
    if (start !== end) {
      return false;
    }
    const range = capsuleRanges(input.value).find((candidate) =>
      event.key === 'Backspace' ? start === candidate.end : start === candidate.start,
    );
    if (!range) {
      return false;
    }
    event.preventDefault();
    const value = input.value;
    /* also remove one space next to the token: the one after it, else the one before it */
    const isSpaceAfter = value[range.end] === ' ';
    const cutEnd = isSpaceAfter ? range.end + 1 : range.end;
    const cutStart = !isSpaceAfter && range.start > 0 && value[range.start - 1] === ' ' ? range.start - 1 : range.start;
    this._setGlobalSearch(value.slice(0, cutStart) + value.slice(cutEnd));
    this._previousCaret = cutStart;
    this.$caret.set(cutStart);
    this.$keyboard.set(-1);
    requestAnimationFrame(() => {
      input.setSelectionRange(cutStart, cutStart);
      this.syncMirror();
    });
    return true;
  }
  private _cycle(count: number, down: boolean) {
    this.$capsuleActive.update((active) => (down ? (active + 1) % count : active <= 0 ? count - 1 : active - 1));
  }
  private _clamp(count: number, down: boolean) {
    this.$capsuleActive.update((active) => (down ? Math.min(active + 1, count - 1) : Math.max(active - 1, 0)));
  }
  public onKeyDown(event: KeyboardEvent): void {
    const key = event.key,
      isUpDown = key === 'ArrowDown' || key === 'ArrowUp',
      isPick = key === 'Enter' || key === 'Tab',
      isEscape = key === 'Escape',
      isDown = key === 'ArrowDown';
    const isTyping = (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) || key === 'Enter';
    if (this.$noApp() && isTyping) {
      event.preventDefault();
      const searchBox = (event.target as HTMLElement).getBoundingClientRect();
      this.logoGuide.nudge(searchBox.left + searchBox.width / 2);
      return;
    }
    const off = () => {
      event.preventDefault();
      event.stopPropagation();
      this.$capsuleOff.set(true);
    };
    if ((key === 'Backspace' || key === 'Delete') && this._capsuleDelete(event)) {
      return;
    }
    if (key.length === 1 && key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const input = event.target as HTMLInputElement,
        caret = input.selectionStart!;
      if (caret === input.selectionEnd) {
        const range = capsuleRanges(input.value).find(
          (candidate) => caret === candidate.end || caret === candidate.start,
        );
        if (range) {
          event.preventDefault();
          const inserted = caret === range.end ? ' ' + key : key + ' ',
            position = caret === range.end ? caret + 2 : caret + 1;
          this._setGlobalSearch(input.value.slice(0, caret) + inserted + input.value.slice(caret));
          this._previousCaret = position;
          this.$caret.set(position);
          this.$keyboard.set(-1);
          this.$capsuleOff.set(false);
          requestAnimationFrame(() => {
            input.setSelectionRange(position, position);
            this.syncMirror();
          });
          return;
        }
      }
    }
    const fieldItems = this.$fieldItems(),
      valueItems = this.$valueItems(),
      personItems = this.atInfinite.$items(),
      capsules = this.$capsuleItems();
    if (this.$fieldOn() && fieldItems.length && isUpDown) {
      event.preventDefault();
      this._cycle(fieldItems.length, isDown);
    } else if (this.$fieldOn() && fieldItems.length && isPick) {
      event.preventDefault();
      this.pickField(fieldItems[this.$fieldIndex()]);
    } else if (this.$fieldOn() && isEscape) {
      off();
    } else if (this.$valueOn() && isUpDown) {
      event.preventDefault();
      this._cycle(valueItems.length, isDown);
    } else if (this.$valueOn() && isPick) {
      event.preventDefault();
      this.pickValue(valueItems[this.$valueIndex()]);
    } else if (this.$valueOn() && isEscape) {
      off();
    } else if (this.$atOn() && personItems.length && isUpDown) {
      event.preventDefault();
      if (isDown && this.$atIndex() === personItems.length - 1 && this.atInfinite.$more()) {
        this.atInfinite.loadMore();
        return;
      }
      this._clamp(personItems.length, isDown);
    } else if (this.$atOn() && personItems.length && isPick) {
      event.preventDefault();
      this.pickAt(personItems[this.$atIndex()]);
    } else if (this.$atOn() && isEscape) {
      off();
    } else if (this.$capsuleOn() && capsules.length && isUpDown) {
      event.preventDefault();
      this._clamp(capsules.length, isDown);
    } else if (this.$capsuleOn() && capsules.length && isPick) {
      event.preventDefault();
      this.pickCapsule(capsules[this.$capsuleIndex()]);
    } else if (this.$capsuleOn() && isEscape) {
      off();
    } else if (isUpDown && this.$results().length) {
      event.preventDefault();
      this.$globalSearchFocus.set(true);
      const count = this.$results().length;
      this.$keyboard.update((current) => (isDown ? Math.min(current + 1, count - 1) : Math.max(current - 1, 0)));
    } else if (key === 'Enter') {
      event.preventDefault();
      const searchResult = this.$results()[this.$keyboard()];
      if (this.$globalSearchFocus() && this.$keyboard() >= 0 && searchResult) {
        this.pickResult(searchResult);
        this.$keyboard.set(-1);
        (event.target as HTMLElement).blur();
      } else if (this.$globalSearchTerm().trim()) {
        this.store.dispatch({ type: 'RUN_TEXT', text: this.$globalSearchTerm() });
        this.$globalSearchFocus.set(false);
        (event.target as HTMLElement).blur();
      }
    } else if (isEscape) {
      this.$globalSearchFocus.set(false);
      this.$keyboard.set(-1);
      (event.target as HTMLElement).blur();
    }
  }
  public pickResult(searchResult: GlobalSearchResult): void {
    const parsed = this.$parsed();
    // in-chat search is literal text: a structured query opens the message through the complex search instead
    if (parsed.isStructured || (parsed.capsules && parsed.capsules.length)) {
      this.store.dispatch({
        type: 'OPEN_COMPLEX_SEARCH_MESSAGE',
        chatId: searchResult.chat.id,
        msgId: searchResult.message.id,
        text: this.$globalSearchTerm(),
      });
      this.$globalSearchFocus.set(false);
      return;
    }
    this.store.dispatch({
      type: 'OPEN_MESSAGE',
      chatId: searchResult.chat.id,
      msgId: searchResult.message.id,
      query: this.$globalSearchTerm(),
      fromGlobal: true,
    });
    this.$globalSearchFocus.set(false);
  }
  public savedClick(): void {
    if (this.$dropdown() !== 'saved' && this.$state().complexSearchOpen) {
      this.store.dispatch({ type: 'CLOSE_COMPLEX_SEARCH' });
    }
    this.toggleDropdown('saved');
  }
  public complexSearchClick(): void {
    this.$dropdown.set(null);
    this.store.dispatch({ type: this.$state().complexSearchOpen ? 'CLOSE_COMPLEX_SEARCH' : 'OPEN_COMPLEX_SEARCH' });
  }
  public tourHub(event: MouseEvent): void {
    this._tour.hub(event.currentTarget as HTMLElement);
  }
  /**
   * A token as it is drawn over the input: the leading `#` / `@` is dimmed and every `_` is invisible, so it reads as a
   * space. The characters stay the same as in the input, or the caret would drift from the text.
   */
  public tokenParts = (token: string): SearchTokenPart[] =>
    token
      .split(/(^[#@]|_)/)
      .filter(Boolean)
      .map((text, index) => ({
        text,
        kind: text === '_' ? 'underscore' : index === 0 && /^[#@]$/.test(text) ? 'sign' : 'text',
      }));
  public unquote = (searchTerm: string) => (searchTerm || '').replace(/_/g, ' ');
  public haystack = messageHaystack;
}
