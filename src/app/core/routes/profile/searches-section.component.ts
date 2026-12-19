import { Component, ChangeDetectionStrategy, inject, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { SearchCardComponent } from './search-card.component';
import { isQueuesEnabled } from '@core/consts/app.consts';
import { AppStore } from '@core/state/app.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { skeletonWidth, skeletonOwner } from '@core/ui-state/skeleton-clock.util';
import { SavedSearch } from '@core/types/saved-searches.types';
import { Infinite } from '@shared/molecules/infinite/infinite-scroll.component';

/** Organism · saved searches & queues section */
@Component({
  selector: 'app-searches-section',
  standalone: true,
  imports: [
    IconComponent,
    FormsModule,
    NgTemplateOutlet,
    SkeletonComponent,
    SkeletonNoteComponent,
    SearchCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './searches-section.component.scss',
  templateUrl: './searches-section.component.html',
})
export class SearchesSectionComponent {
  public readonly store = inject(AppStore);
  public readonly savedSearchesStore = inject(SavedSearchesStore);
  public readonly isQueuesEnabled = isQueuesEnabled;
  public skeletonWidth = skeletonWidth;
  public range = (count: number) => Array.from({ length: count }, (_, index) => index);
  public readonly $scope = signal<'mine' | 'team'>('mine');
  public readonly $favoriteOnly = signal(false);
  public readonly $searchTerm = signal('');
  public readonly $rows = computed<SavedSearch[]>(() => {
    const searchTerm = this.$searchTerm().trim(),
      isFavoriteOnly = this.$favoriteOnly();
    return (this.$scope() === 'team' ? this.savedSearchesStore.team() : this.savedSearchesStore.mine())
      .filter((search) => !isFavoriteOnly || this.savedSearchesStore.isPinned(search.id))
      .filter((search) => !searchTerm || search.name.includes(searchTerm));
  });
  public readonly $resetKey = computed(
    () => this.$scope() + '|' + this.$favoriteOnly() + '|' + this.$searchTerm().trim(),
  );
  public readonly infinite = new Infinite<SavedSearch>(
    () => this.$rows(),
    () => this.$resetKey(),
    15,
    15,
  );
  public loading = () => skeletonOwner('savedSearches', this.$resetKey(), 650);
  public onScroll(event: Event): void {
    const element = event.target as HTMLElement;
    if (element.scrollTop + element.clientHeight > element.scrollHeight - 500) {
      this.infinite.request();
    }
  }
}
