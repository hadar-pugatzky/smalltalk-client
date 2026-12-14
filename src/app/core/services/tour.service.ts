import { Injectable, NgZone, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TourService {
  private zone = inject(NgZone);
  hub(el: HTMLElement): void {
    this.zone.runOutsideAngular(() => (window as any).STTour?.hub(el));
  }
  basics(): void {
    this.zone.runOutsideAngular(() => (window as any).STTour?.basics());
  }
}
