import { range } from '@core/domain/array.util';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AppStore } from '@core/state/app.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { SavedSearch } from '@core/types/saved-searches.types';
import {
  SAVED_MENU_SIDE_MAX_HEIGHT,
  SAVED_SEARCH_PAGE,
  SAVED_SEARCH_ROW_HEIGHT,
} from '@features/layout/consts/saved-menu.consts';

/** Molecule · saved-searches quick menu (mine / team), virtualized with paged loading */
@Component({
  selector: 'app-saved-menu',
  standalone: true,
  imports: [FormsModule, IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './saved-menu.component.html',
  styleUrl: './saved-menu.component.scss',
})
export class SavedMenuComponent implements OnDestroy {
  public readonly $anchor = input.required<HTMLElement>({ alias: 'anchor' });
  /** `below` the anchor (top bar) or to its `side` (the side nav, opening away from the screen edge) */
  public readonly $placement = input<'below' | 'side'>('below', { alias: 'placement' });
  /** only the user's own searches: no mine / team tabs (the side nav's star) */
  public readonly $isMineOnly = input(false, { alias: 'isMineOnly' });
  public readonly closed = output<void>();
  public readonly store = inject(AppStore);
  public readonly savedSearchesStore = inject(SavedSearchesStore);
  private _$listElement = viewChild<ElementRef<HTMLElement>>('list');
  public readonly ROW_HEIGHT = SAVED_SEARCH_ROW_HEIGHT;
  public rect!: DOMRect;
  public right = 8;
  public top = 0;
  public readonly $tab = signal<'mine' | 'team'>('mine');
  public readonly $searchTerm = signal('');
  public readonly $limit = signal(SAVED_SEARCH_PAGE);
  public readonly $loading = signal(false);
  public readonly $top = signal(0);
  public readonly $teamPins = signal<string[]>([]);
  private _pinSnap = new Set<string>();
  private _timer: any = 0;

  public readonly $normalizedSearchTerm = computed(() => this.$searchTerm().trim().toLowerCase());
  private _match = (savedSearches: SavedSearch[]) => {
    const searchTerm = this.$normalizedSearchTerm();
    return searchTerm
      ? savedSearches.filter((savedSearch) => (savedSearch.name || '').toLowerCase().includes(searchTerm))
      : savedSearches;
  };
  public readonly $filteredMine = computed(() => this._match(this.savedSearchesStore.mine()));
  public readonly $filteredTeam = computed(() => this._match(this.savedSearchesStore.team()));
  public readonly $all = computed(() => {
    this.$tab();
    const savedSearches = this.$tab() === 'mine' ? this.$filteredMine() : this.$filteredTeam();
    const pinRank = (savedSearch: SavedSearch) => (this._pinSnap.has(savedSearch.id) ? 1 : 0);
    return savedSearches
      .map((savedSearch, index) => [savedSearch, index] as const)
      .sort((first, second) => pinRank(second[0]) - pinRank(first[0]) || first[1] - second[1])
      .map((entry) => entry[0]);
  });
  public readonly $shown = computed(() => Math.min(this.$limit(), this.$all().length));
  public readonly $more = computed(() => this.$shown() < this.$all().length);
  public readonly $total = computed(() => this.$shown() + (this.$more() ? 3 : 0));
  public readonly $viewHeight = computed(() =>
    Math.min(
      SAVED_SEARCH_ROW_HEIGHT * 9,
      Math.max(SAVED_SEARCH_ROW_HEIGHT * 3, this.$total() * SAVED_SEARCH_ROW_HEIGHT),
    ),
  );
  public readonly $window = computed(() => {
    const scrollTop = this.$top(),
      firstIndex = Math.max(0, Math.floor(scrollTop / SAVED_SEARCH_ROW_HEIGHT) - 4),
      lastIndex = Math.min(this.$total(), Math.ceil((scrollTop + this.$viewHeight()) / SAVED_SEARCH_ROW_HEIGHT) + 4);
    const indexes: number[] = [];
    range(firstIndex, lastIndex).forEach((index) => {
      indexes.push(index);
    });
    return indexes;
  });

  public ngOnInit(): void {
    this.rect = this.$anchor().getBoundingClientRect();
    if (this.$placement() === 'side') {
      this.right = Math.max(8, innerWidth - this.rect.left + 8);
      this.top = Math.max(8, Math.min(this.rect.top, innerHeight - SAVED_MENU_SIDE_MAX_HEIGHT));
    } else {
      this.right = Math.min(Math.max(8, innerWidth - this.rect.right), Math.max(8, innerWidth - 338));
      this.top = this.rect.bottom + 6;
    }
    this._snap();
  }
  private _snap(): void {
    this._pinSnap = new Set(
      this.$tab() === 'mine'
        ? this.savedSearchesStore
            .mine()
            .filter((savedSearch) => savedSearch.pinned)
            .map((savedSearch) => savedSearch.id)
        : this.$teamPins(),
    );
  }
  private _reset(): void {
    clearTimeout(this._timer);
    this.$loading.set(false);
    this.$limit.set(SAVED_SEARCH_PAGE);
    this.$top.set(0);
    const element = this._$listElement()?.nativeElement;
    if (element) {
      element.scrollTop = 0;
    }
  }
  public setTab(tab: 'mine' | 'team'): void {
    this.$tab.set(tab);
    this._snap();
    this._reset();
  }
  public setQuery(value: string): void {
    this.$searchTerm.set(value);
    this._reset();
  }
  public isPin = (savedSearch: SavedSearch) =>
    this.$tab() === 'mine' ? !!savedSearch.pinned : this.$teamPins().includes(savedSearch.id);
  public togglePin(savedSearch: SavedSearch): void {
    if (this.$tab() === 'mine') {
      this.store.dispatch({ type: 'PIN_SEARCH', id: savedSearch.id });
    } else {
      this.$teamPins.update((pins) =>
        pins.includes(savedSearch.id) ? pins.filter((pinId) => pinId !== savedSearch.id) : [...pins, savedSearch.id],
      );
    }
  }
  public highlight(name: string): [string, string, string] | null {
    const searchTerm = this.$normalizedSearchTerm();
    if (!searchTerm) {
      return null;
    }
    const found = name.toLowerCase().indexOf(searchTerm);
    if (found < 0) {
      return null;
    }
    return [name.slice(0, found), name.slice(found, found + searchTerm.length), name.slice(found + searchTerm.length)];
  }
  private _loadMore(): void {
    if (!this.$more() || this.$loading()) {
      return;
    }
    this.$loading.set(true);
    this._timer = setTimeout(() => {
      this.$limit.update((limit) => limit + SAVED_SEARCH_PAGE);
      this.$loading.set(false);
    }, 450);
  }
  public onScroll(event: Event): void {
    const scrollTop = (event.currentTarget as HTMLElement).scrollTop;
    this.$top.set(scrollTop);
    if (scrollTop + this.$viewHeight() > this.$shown() * SAVED_SEARCH_ROW_HEIGHT - SAVED_SEARCH_ROW_HEIGHT * 4) {
      this._loadMore();
    }
  }
  public ngOnDestroy(): void {
    clearTimeout(this._timer);
  }
}
