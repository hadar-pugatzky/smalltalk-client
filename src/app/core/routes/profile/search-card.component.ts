import {
  Component,
  ChangeDetectionStrategy,
  inject,
  input,
  output,
  signal,
  viewChild,
  ElementRef,
  computed,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { SwitchComponent } from '@shared/atoms/switch/switch.component';
import { SearchChipsComponent } from '@shared/molecules/search-chips/search-chips.component';
import { AppStore } from '@core/state/app.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { QueueItemsStore } from '@core/state/queue-items.store';
import { AppsStore } from '@core/state/apps.store';
import { ownerName } from '@core/domain/saved-searches.model';
import { SavedSearch } from '@core/types/saved-searches.types';
import { isQueuesEnabled } from '@core/consts/app.consts';
import { QueueModel } from '@core/domain/queues.model';

/** Molecule · one saved-search card */
@Component({
  selector: 'app-search-card',
  standalone: true,
  imports: [DatePipe, IconComponent, FormsModule, AppStackComponent, SwitchComponent, SearchChipsComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './search-card.component.scss',
  templateUrl: './search-card.component.html',
})
export class SearchCardComponent {
  public readonly store = inject(AppStore);
  public readonly savedSearchesStore = inject(SavedSearchesStore);
  private readonly _queueItemsStore = inject(QueueItemsStore);
  public readonly appsStore = inject(AppsStore);
  public readonly $savedSearch = input.required<SavedSearch>({ alias: 'savedSearch' });
  public readonly $mine = input(true, { alias: 'mine' });
  public readonly $pinned = input(false, { alias: 'pinned' });
  public readonly pin = output<void>();
  public readonly $rename = signal(false);
  public readonly $nameDraft = signal('');
  private _$rowIndex = viewChild<ElementRef<HTMLInputElement>>('renameInput');
  public readonly $owner = computed(() => (this.$mine() ? '' : ownerName(this.$savedSearch())));
  public readonly isQueuesEnabled = isQueuesEnabled;
  public readonly $isQueue = computed(() => this.savedSearchesStore.isQueue(this.$savedSearch().id));
  public readonly $messageCount = computed(() =>
    QueueModel.count(this._queueItemsStore.queueState(), this.$savedSearch().id),
  );
  public startRename(): void {
    this.$nameDraft.set(this.$savedSearch().name);
    this.$rename.set(true);
    setTimeout(() => this._$rowIndex()?.nativeElement.focus());
  }
  public doRename(): void {
    this.store.dispatch({
      type: 'RENAME_SEARCH',
      id: this.$savedSearch().id,
      name: this.$nameDraft().trim() || this.$savedSearch().name,
    });
    this.$rename.set(false);
  }
  public toggleQueue(): void {
    this.store.dispatch({ type: 'TOGGLE_QUEUE', id: this.$savedSearch().id });
  }
}
