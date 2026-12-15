import { Injectable, NgZone, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TourService {
  private _zone = inject(NgZone);
  public hub(el: HTMLElement): void {
    this._zone.runOutsideAngular(() => (window as any).STTour?.hub(el));
  }
  public basics(): void {
    this._zone.runOutsideAngular(() => (window as any).STTour?.basics());
  }
}
