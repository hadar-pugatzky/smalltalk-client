import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, input, signal } from '@angular/core';
import { QueueModel } from '@core/domain/queues.model';
import { AppStore } from '@core/state/app.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { QueuesStore } from '@core/state/queues.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';

/** Organism · permanent side navigation (pages + first saved searches) */
@Component({
  selector: 'app-navigation-drawer',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './navigation-drawer.component.scss',
  templateUrl: './navigation-drawer.component.html',
})
export class NavigationDrawerComponent implements OnDestroy {
  public readonly store = inject(AppStore);
  public readonly savedSearchesStore = inject(SavedSearchesStore);
  public readonly queuesStore = inject(QueuesStore);
  public readonly $mini = input(false, { alias: 'mini' });
  public readonly $width = input<number>(0, { alias: 'width' });
  public readonly $loaded = signal(false);
  private _timer = setTimeout(() => this.$loaded.set(true), 900 + Math.random() * 900);
  public readonly $state = computed(() => this.store.$state());
  public readonly $items = computed(() => [
    { page: 'chats', match: ['chats'], icon: 'home', label: 'עמוד ראשי', count: 0, load: false },
    { page: 'profile', match: ['profile', 'alerts'], icon: 'user', label: 'הפרופיל שלי', count: 0, load: false },
    {
      page: 'queues',
      match: ['queues'],
      icon: 'queue',
      label: 'תורים',
      count: QueueModel.total(this.queuesStore.queueState()),
      load: true,
    },
  ]);
  public ngOnDestroy(): void {
    clearTimeout(this._timer);
  }
}
