import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { EasterEggService } from '@core/services/easter-egg.service';
import { LogoGuideService } from '@core/services/logo-guide.service';
import { LogoComponent } from '@shared/atoms/logo/logo.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { APP_SLEEPER_SIZE } from '@core/consts/easter-egg.consts';
import { SLEEP_LABELS } from '@features/easter-eggs/mapping/easter-eggs.label-map';

/**
 * Organism · the app falls asleep (easter egg): after two minutes with no input the lights go down, the avatars nod off, the
 * bubbles droop (`.app.is-asleep` in the app styles), a moon comes up and the logo leaves its place to snore, big, in the
 * middle of the screen. A shake of the mouse (or a key) brings a smooth dawn: the moon sets, a sun rises, the logo says it's
 * awake and flies back home. Nothing here takes clicks: they go through.
 */
@Component({
  selector: 'app-sleep',
  standalone: true,
  imports: [LogoComponent, PortalDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app-sleep.component.scss',
  templateUrl: './app-sleep.component.html',
})
export class AppSleepComponent {
  public readonly easterEggs = inject(EasterEggService);
  private readonly _logoGuide = inject(LogoGuideService);
  public readonly labels = SLEEP_LABELS;
  public readonly sleeperSize = APP_SLEEPER_SIZE;
  /**
   * The box the big logo sleeps in (the whole window, so it is in the middle of the screen whatever is open), and where the logo
   * lives (the side nav, or under the app picker while it is out), as an offset from the box's center and a
   * scale: it flies from there and back. Read when it falls asleep and when it wakes.
   */
  public readonly $sleeperBox = computed(() => {
    const phase = this.easterEggs.$sleepPhase();
    if (phase === 'awake') {
      return null;
    }
    // it falls asleep from wherever it shows, but always wakes back to the side nav; with no app chosen it fades out there
    const isAway = this._logoGuide.$isAway();
    const rect = new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    const home = document
      .querySelector(isAway && phase === 'asleep' ? '.logo-guide-roller svg' : '.navbar .brand svg')
      ?.getBoundingClientRect();
    return {
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      homeX: home ? home.left + home.width / 2 - (rect.left + rect.width / 2) : 0,
      homeY: home ? home.top + home.height / 2 - (rect.top + rect.height / 2) : 0,
      homeScale: home ? home.width / APP_SLEEPER_SIZE : 1,
      isAway,
    };
  });

  constructor() {
    const stopWatching = this.easterEggs.watchIdle();
    inject(DestroyRef).onDestroy(stopWatching);
  }
}
