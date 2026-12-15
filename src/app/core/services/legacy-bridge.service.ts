import { Injectable, NgZone, effect, inject } from '@angular/core';
import { D, TZ, appHas, chatInRange } from '@core/data/corpus.db';
import { AppStore } from '@core/state/app.store';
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
  private _zone = inject(NgZone);
  private _isStarted = false;
  constructor() {
    const w = window as any;
    w.STData = D;
    w.TZ = TZ;
    w.STAppHas = appHas;
    w.STChatInRange = chatInRange;
    w.STDispatch = (a: any) => this._zone.run(() => this._store.dispatch(a));
    effect(() => {
      w.STState = this._store.$st();
    });
  }
  /** panes API used by the tour helpers (set by the shell) */
  public setPanes(p: { usr: (on: boolean) => void; chat: (on: boolean) => void }): void {
    (window as any).STPanes = p;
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
