import { Injectable, NgZone, effect, inject } from '@angular/core';
import { D, TZ, appHas, chatInRange } from '@core/data/db';
import { AppStore } from '@core/state/app.store';
import { startKeyboard } from './engines/kbd.engine';
import { startTour } from './engines/tour.engine';

/**
 * Bridges the prototype's framework-free keyboard + tour layers to the Angular store.
 * They read window.STState / STData and act through window.STDispatch; they run outside
 * the Angular zone (they observe the whole DOM) and re-enter it only to dispatch.
 */
@Injectable({ providedIn: 'root' })
export class LegacyBridge {
  private store = inject(AppStore);
  private zone = inject(NgZone);
  private started = false;
  constructor() {
    const w = window as any;
    w.STData = D; w.TZ = TZ; w.STAppHas = appHas; w.STChatInRange = chatInRange;
    w.STDispatch = (a: any) => this.zone.run(() => this.store.dispatch(a));
    effect(() => { w.STState = this.store.st(); });
  }
  /** panes API used by the tour helpers (set by the shell) */
  setPanes(p: { usr: (on: boolean) => void; chat: (on: boolean) => void }): void { (window as any).STPanes = p; }
  start(): void {
    if (this.started) return; this.started = true;
    this.zone.runOutsideAngular(() => { startKeyboard(); startTour(); });
  }
}

@Injectable({ providedIn: 'root' })
export class TourService {
  private zone = inject(NgZone);
  hub(el: HTMLElement): void { this.zone.runOutsideAngular(() => (window as any).STTour?.hub(el)); }
  basics(): void { this.zone.runOutsideAngular(() => (window as any).STTour?.basics()); }
}
