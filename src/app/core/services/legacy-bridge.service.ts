import { Injectable, NgZone, effect, inject } from '@angular/core';
import { corpus, TIME_ZONE, appHas, chatInRange } from '@core/data/corpus.db';
import { AppStore } from '@core/state/app.store';
import { SearchStore } from '@core/state/search.store';
import { startKeyboard } from './engines/keyboard.engine';
import { startTour } from './engines/tour.engine';

/**
 * Bridges the prototype's framework-free keyboard + tour layers to the Angular store.
 * They read window.STState / STData and act through window.STDispatch; they run outside
 * the Angular zone (they observe the whole DOM) and re-enter it only to dispatch.
 */
@Injectable({ providedIn: 'root' })
export class LegacyBridge {
  private _store = inject(AppStore);
  private _searchStore = inject(SearchStore);
  private _zone = inject(NgZone);
  private _isStarted = false;
  constructor() {
    const globalWindow = window as any;
    globalWindow.STData = corpus;
    globalWindow.TIME_ZONE = TIME_ZONE;
    globalWindow.STAppHas = appHas;
    globalWindow.STChatInRange = chatInRange;
    globalWindow.STDispatch = (action: any) => this._zone.run(() => this._store.dispatch(action));
    effect(() => {
      /* the engines still read the searches under their old AppState keys */
      globalWindow.STState = {
        ...this._store.$state(),
        complexSearchRun: this._store.$complexSearchRun(),
        listSearch: this._searchStore.combinedSearchText(),
        chatSearch: this._searchStore.chatSearchText(),
      };
    });
  }
  /** panes API used by the tour helpers (set by the shell) */
  public setPanes(panes: { users: (on: boolean) => void; chat: (on: boolean) => void }): void {
    (window as any).STPanes = panes;
  }
  public start(): void {
    if (this._isStarted) {
      return;
    }
    this._isStarted = true;
    this._zone.runOutsideAngular(() => {
      startKeyboard();
      startTour();
    });
  }
}
