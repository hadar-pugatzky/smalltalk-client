import { Component, ChangeDetectionStrategy, inject, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { SearchCardComponent } from './search-card.component';
import { AppStore } from '@core/state/app.store';
import { QueuesStore } from '@core/state/queues.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { skeletonWidth, skeletonOwner } from '@core/ui-state/skeleton-clock.util';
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
  public readonly queuesStore = inject(QueuesStore);
  public readonly savedSearchesStore = inject(SavedSearchesStore);
  public skeletonWidth = skeletonWidth;
  public range = (count: number) => Array.from({ length: count }, (_, index) => index);
  public readonly $scope = signal<'mine' | 'team'>('mine');
  public readonly $favoriteOnly = signal(false);
  public readonly $searchTerm = signal('');
  public readonly $teamPins = signal<string[]>([]);
  public readonly $activeQueueCount = computed(
    () => this.queuesStore.entities().filter((queue: any) => queue.active).length,
  );
  public readonly $rows = computed<any[]>(() => {
    const isMine = this.$scope() !== 'team',
      searchTerm = this.$searchTerm().trim(),
      pins = this.$teamPins(),
      isFavorite = this.$favoriteOnly();
    return (isMine ? this.savedSearchesStore.mine() : this.savedSearchesStore.team())
      .filter((search: any) => !isFavorite || (isMine ? !!search.pinned : pins.includes(search.id)))
      .filter((search: any) => !searchTerm || (search.name + ' ' + (search.note || '')).includes(searchTerm));
  });
  public readonly $resetKey = computed(
    () => this.$scope() + '|' + this.$favoriteOnly() + '|' + this.$searchTerm().trim(),
  );
  public readonly infinite = new Infinite<any>(
    () => this.$rows(),
    () => this.$resetKey(),
    15,
    15,
  );
  public loading = () => skeletonOwner('savedSearches', this.$resetKey(), 650);
  public isFavorite = (search: any) =>
    this.$scope() !== 'team' ? !!search.pinned : this.$teamPins().includes(search.id);
  public pin(search: any): void {
    if (this.$scope() !== 'team') {
      this.store.dispatch({ type: 'PIN_SEARCH', id: search.id });
    } else {
      this.$teamPins.update((pins) =>
        pins.includes(search.id) ? pins.filter((pinId) => pinId !== search.id) : [...pins, search.id],
      );
    }
  }
  public onScroll(event: Event): void {
    const element = event.target as HTMLElement;
    if (element.scrollTop + element.clientHeight > element.scrollHeight - 500) {
      this.infinite.request();
    }
  }
}
