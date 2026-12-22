import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import { isQueuesEnabled } from '@core/consts/app.consts';
import { QueueModel } from '@core/domain/queues.model';
import { AppStore } from '@core/state/app.store';
import { AlertsStore } from '@core/state/alerts.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { QueueItemsStore } from '@core/state/queue-items.store';
import { EasterEggService } from '@core/services/easter-egg.service';
import { LogoGuideService } from '@core/services/logo-guide.service';
import { ReloadShowService } from '@core/services/reload-show.service';
import { LOGO_DOUBLE_CLICK_MS } from '@core/consts/easter-egg.consts';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { LogoComponent } from '@shared/atoms/logo/logo.component';
import { SavedMenuComponent } from '@features/layout/molecules/saved-menu/saved-menu.component';
import { LogoSpeechComponent } from '@features/easter-eggs/molecules/logo-speech/logo-speech.component';

/** Organism · permanent icon-only side navigation (pages + saved searches popup); names show on hover */
@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [IconComponent, LogoComponent, NzToolTipModule, SavedMenuComponent, LogoSpeechComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './navbar.component.scss',
  templateUrl: './navbar.component.html',
})
export class NavbarComponent implements OnDestroy {
  public readonly store = inject(AppStore);
  public readonly alertsStore = inject(AlertsStore);
  public readonly savedSearchesStore = inject(SavedSearchesStore);
  public readonly queueItemsStore = inject(QueueItemsStore);
  public readonly easterEggs = inject(EasterEggService);
  public readonly logoGuide = inject(LogoGuideService);
  public readonly reloadShow = inject(ReloadShowService);
  private _brandClickTimer: ReturnType<typeof setTimeout> | undefined;
  public readonly $loaded = signal(false);
  public readonly $isSavedOpen = signal(false);
  private _timer = setTimeout(() => this.$loaded.set(true), 900 + Math.random() * 900);
  public readonly $state = computed(() => this.store.$state());
  public readonly $items = computed(() => [
    { page: 'chats', match: ['chats'], icon: 'home', label: 'עמוד ראשי', shortcut: 'Alt+1', count: 0, load: false },
    {
      page: 'profile',
      match: ['profile'],
      icon: 'user',
      label: 'הפרופיל שלי',
      shortcut: 'Alt+2',
      count: 0,
      load: false,
    },
    ...(isQueuesEnabled
      ? [
          {
            page: 'queues',
            match: ['queues'],
            icon: 'queue',
            label: 'תורים',
            shortcut: 'Alt+3',
            count: QueueModel.total(this.queueItemsStore.queueState()),
            load: true,
          },
        ]
      : []),
  ]);
  public toggleSaved(): void {
    this.$isSavedOpen.update((isOpen) => !isOpen);
  }
  /**
   * A click on the logo resets the view and reloads the page (the reload show plays), but only once it is clear no second click
   * follows: a double-click is the logo easter egg and must not reset. A keyboard press (`detail` 0) resets at once.
   */
  public onBrandClick(event: MouseEvent): void {
    clearTimeout(this._brandClickTimer);
    if (event.detail === 0) {
      this._resetAndReload();
      return;
    }
    if (event.detail === 1) {
      this._brandClickTimer = setTimeout(() => this._resetAndReload(), LOGO_DOUBLE_CLICK_MS);
    }
  }
  /** the logo can't talk from its corner while it is out */
  public onBrandDoubleClick(): void {
    if (!this.logoGuide.$isAway()) {
      this.easterEggs.logoTalk();
    }
  }

  public ngOnDestroy(): void {
    clearTimeout(this._timer);
    clearTimeout(this._brandClickTimer);
  }

  private _resetAndReload(): void {
    this.store.dispatch({ type: 'RESET_ALL' });
    this.reloadShow.reloadPage();
  }
}
