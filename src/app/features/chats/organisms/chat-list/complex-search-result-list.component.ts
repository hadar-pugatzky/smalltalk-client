import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { filtersActive } from '@core/domain/facets.util';
import { copyText } from '@core/domain/query.engine';
import { complexSearchResultsView } from '@core/domain/search-results.util';
import { AppStore } from '@core/state/app.store';
import { SearchStore } from '@core/state/search.store';
import { ComplexSearchResultsView } from '@core/types/complex-search.types';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { MultiHighlightComponent } from '@shared/atoms/highlight/multi-highlight.component';
import { SkeletonChatRowsComponent } from '@shared/molecules/skeletons/skeleton-chat-rows.component';
import { ChatReadTicksComponent } from '@shared/molecules/read-ticks/chat-read-ticks.component';
import { COMPLEX_SEARCH_SORTS } from '@core/consts/facets.consts';
import { RESULTS_REFRESHED_MS } from '@features/chats/consts/results.consts';
import { dateRangeLabel } from '@core/domain/date-range.util';

/** Organism · complex / general search results as chat rows; scrolling to the end loads the next page */
@Component({
  selector: 'app-complex-search-result-list',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    SkeletonNoteComponent,
    MultiHighlightComponent,
    SkeletonChatRowsComponent,
    ChatReadTicksComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './complex-search-result-list.component.scss',
  templateUrl: './complex-search-result-list.component.html',
})
export class ComplexSearchResultListComponent implements AfterViewChecked, OnDestroy {
  public readonly store = inject(AppStore);
  private _searchStore = inject(SearchStore);
  private _$sent = viewChild<ElementRef<HTMLElement>>('sent');
  private _io: IntersectionObserver | null = null;
  private _observed: HTMLElement | null = null;
  /** the active date range, to say where nothing matched */
  public readonly $rangeLabel = computed(() => dateRangeLabel(this.store.$state().range));
  /** true for a moment after a search run finishes, so a reload (even of the same search) is visible */
  public readonly $isRefreshed = signal(false);
  private _refreshTimer: ReturnType<typeof setTimeout> | undefined;
  private _lastRunCount = this.store.$resultsRunCount();
  private _flashOnRun = effect(() => {
    const runCount = this.store.$resultsRunCount();
    if (runCount === this._lastRunCount) {
      return;
    }
    this._lastRunCount = runCount;
    clearTimeout(this._refreshTimer);
    /* off for a frame first, so back-to-back runs restart the animation */
    this.$isRefreshed.set(false);
    requestAnimationFrame(() => {
      this.$isRefreshed.set(true);
      this._refreshTimer = setTimeout(() => this.$isRefreshed.set(false), RESULTS_REFRESHED_MS);
    });
  });
  public readonly sorts = COMPLEX_SEARCH_SORTS;
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly $state = computed<any>(() => this.store.$state());
  public readonly $view = computed<ComplexSearchResultsView | null>(() => {
    const type = this._searchStore.activeResultsType(),
      ranQuery = this.store.$complexSearchRun(),
      appliedState = this.store.$appliedState();
    if (!type || !ranQuery) {
      return null;
    }
    return complexSearchResultsView(
      this._searchStore.searchMapper()[type],
      ranQuery,
      appliedState.complexSearchFilters,
      appliedState.complexSearchModes,
      appliedState.complexSearchSort,
      this._searchStore.resultsTotal(),
    );
  });
  /** general (top bar) results show the typed text; complex results the saved query's name */
  public readonly $isGeneral = computed(() => this._searchStore.activeResultsType() === 'generalSearch');
  public readonly $generalText = computed(() => this._searchStore.searchMapper().generalSearch.query?.text ?? '');
  public editQuery(): void {
    const generalQuery = this._searchStore.searchMapper().generalSearch.query?.complexQuery;
    this.store.dispatch({ type: 'OPEN_COMPLEX_SEARCH', complexQuery: this.$isGeneral() ? generalQuery : undefined });
  }
  public readonly $terms = computed(() => this.store.$complexSearchRun()?.terms || []);
  public readonly $activeFilterCount = computed(() => filtersActive(this.$state().complexSearchFilters));
  public readonly $loading = computed(() => this.$view()?.phase === 'loading');
  public loadMore(): void {
    const type = this._searchStore.activeResultsType();
    if (type) {
      this._searchStore.loadMore(type);
    }
  }
  public cancel(): void {
    const type = this._searchStore.activeResultsType();
    if (type) {
      this._searchStore.cancel(type);
    }
  }
  public retry(): void {
    const type = this._searchStore.activeResultsType();
    if (type) {
      this._searchStore.retry(type);
    }
  }
  public ngAfterViewChecked(): void {
    const element = this._$sent()?.nativeElement || null,
      view = this.$view(),
      isCan = !!view && view.phase === 'ready' && !view.isLoadingMore && view.hasMore;
    if (element === this._observed && !!this._io === isCan) {
      return;
    }
    this._io?.disconnect();
    this._io = null;
    this._observed = element;
    if (!element || !isCan) {
      return;
    }
    this._io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          this.loadMore();
        }
      },
      { root: element.closest('.scroll'), rootMargin: '0px 0px 160px 0px' },
    );
    this._io.observe(element);
  }
  public copyLink(): void {
    copyText(location.href);
    this.store.dispatch({ type: 'TOAST', text: 'הקישור לתוצאות הועתק · כולל השאילתה והסינונים', icon: 'link' });
  }
  public ngOnDestroy(): void {
    this._io?.disconnect();
    clearTimeout(this._refreshTimer);
  }
}
