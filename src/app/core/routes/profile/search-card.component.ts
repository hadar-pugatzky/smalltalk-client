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
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { SwitchComponent } from './switch.component';
import { SearchChipsComponent } from './search-chips.component';
import { AppStore } from '@core/state/app.store';
import { QueuesStore } from '@core/state/queues.store';
import { AppsStore } from '@core/state/apps.store';
import { analyst } from '@core/domain/saved-searches.model';
import { QueueModel } from '@core/domain/queues.model';

/** Molecule · one saved-search card */
@Component({
  selector: 'app-search-card',
  standalone: true,
  imports: [IconComponent, FormsModule, AppStackComponent, SwitchComponent, SearchChipsComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './search-card.component.scss',
  templateUrl: './search-card.component.html',
})
export class SearchCardComponent {
  public readonly store = inject(AppStore);
  public readonly queuesStore = inject(QueuesStore);
  public readonly appsStore = inject(AppsStore);
  public readonly $savedSearch = input.required<any>({ alias: 'savedSearch' });
  public readonly $mine = input(true, { alias: 'mine' });
  public readonly $pinned = input(false, { alias: 'pinned' });
  public readonly pin = output<void>();
  public readonly $rename = signal(false);
  public readonly $nameDraft = signal('');
  private _$rowIndex = viewChild<ElementRef<HTMLInputElement>>('renameInput');
  public readonly $owner = computed(() => (this.$mine() ? null : analyst(this.$savedSearch().owner)));
  public readonly $queue = computed<any>(
    () => this.queuesStore.entities().find((queue: any) => queue.searchId === this.$savedSearch().id) || null,
  );
  public readonly $pendingCount = computed(() => {
    const queue = this.$queue();
    return queue && queue.active ? QueueModel.pending(this.queuesStore.queueState(), queue.id).length : 0;
  });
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
    this.store.dispatch({ type: 'TOGGLE_QUEUE', search: this.$savedSearch() });
  }
  public copyMine(): void {
    const search = this.$savedSearch();
    this.store.dispatch({
      type: 'SAVE_SEARCH',
      search: { ...search, name: search.name + ' — עותק שלי', shared: false, owner: 'me', subscriberCount: 0 },
    });
  }
}
