import { Injectable, signal } from '@angular/core';
import { LogoNudge } from '../types/logo-guide.types';

/**
 * What the rest of the app tells the logo guide (`features/layout/organisms/logo-guide`) and what it tells back. While no app is
 * chosen the logo leaves its corner and waits under the app picker, instead of instruction texts in every empty pane.
 */
@Injectable({ providedIn: 'root' })
export class LogoGuideService {
  /** the logo left its place in the side nav */
  public readonly $isAway = signal(false);
  /** the app picker is outlined: this is where to start */
  public readonly $isCalling = signal(false);
  public readonly $isPickerOpen = signal(false);
  public readonly $nudge = signal<LogoNudge | null>(null);

  /** Something that needs an app was tried without one: the logo peeks out under that place and says so. */
  public nudge(clientX: number): void {
    this.$nudge.set({ clientX });
  }
}
