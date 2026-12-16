import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, input, signal } from '@angular/core';
import { STQ } from '@core/domain/queues.model';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';

/** Organism · permanent side navigation (pages + first saved searches) */
@Component({
  selector: 'app-nav-drawer',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './nav-drawer.component.scss',
  templateUrl: './nav-drawer.component.html',
})
export class NavDrawerComponent implements OnDestroy {
  public readonly store = inject(AppStore);
  public readonly $mini = input(false, { alias: 'mini' });
  public readonly $w = input<number>(0, { alias: 'w' });
  public readonly $loaded = signal(false);
  private _t = setTimeout(() => this.$loaded.set(true), 900 + Math.random() * 900);
  public readonly $s = computed(() => this.store.$st());
  public readonly $items = computed(() => [
    { page: 'chats', match: ['chats'], icon: 'home', label: 'עמוד ראשי', n: 0, load: false },
    { page: 'profile', match: ['profile', 'alerts'], icon: 'user', label: 'הפרופיל שלי', n: 0, load: false },
    { page: 'queues', match: ['queues'], icon: 'queue', label: 'תורים', n: STQ.total(this.$s()), load: true },
  ]);
  public ngOnDestroy(): void {
    clearTimeout(this._t);
  }
}
