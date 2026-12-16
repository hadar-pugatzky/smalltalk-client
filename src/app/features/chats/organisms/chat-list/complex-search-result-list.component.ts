import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { TIME_ZONE } from '@core/data/corpus.db';
import { filtersActive } from '@core/domain/facets.util';
import { copyText } from '@core/domain/query.engine';
import { COMPLEX_SEARCH_API } from '@core/api/complex-search.api';
import { ComplexSearchStaged } from '@core/api/complex-search-staged.state';
import { AppStore } from '@core/state/app.store';
import { skeletonWidth } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { MultiHighlightComponent } from '@shared/atoms/highlight/multi-highlight.component';
import { SkeletonChatRowsComponent } from '@shared/molecules/skeletons/skeleton-chat-rows.component';
import { ChatReadTicksComponent } from '@shared/molecules/read-ticks/chat-read-ticks.component';
import { COMPLEX_SEARCH_SORTS } from '@core/consts/facets.consts';

/** Organism · complex-search results as chat rows (3-stage: ids → rows → matches) */
@Component({
  selector: 'app-complex-search-result-list',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    SkeletonComponent,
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
  public readonly staged = new ComplexSearchStaged(inject(COMPLEX_SEARCH_API));
  private _$sent = viewChild<ElementRef<HTMLElement>>('sent');
  private _io: IntersectionObserver | null = null;
  private _observed: HTMLElement | null = null;
  public readonly sorts = COMPLEX_SEARCH_SORTS;
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly skeletonWidth = skeletonWidth;
  public readonly $state = computed<any>(() => this.store.$state());
  public readonly $view = this.staged.$state;
  public readonly $terms = computed(() => this.$state().complexSearchRun?.terms || []);
  public readonly $activeFilterCount = computed(() => filtersActive(this.$state().complexSearchFilters));
  public readonly $loading = computed(() => this.$view().phase === 's1');
  constructor() {
    effect(() => {
      const state = this.$state();
      this.staged.bind(state.complexSearchRun, state.complexSearchFilters, state.complexSearchModes, state.complexSearchSort);
    });
  }
  public ngAfterViewChecked(): void {
    const element = this._$sent()?.nativeElement || null,
      isCan = this.$view().phase === 'ready' && !this.$view().more && this.$view().next != null;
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
          this.staged.loadMore();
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
    this.staged.destroy();
  }
}
