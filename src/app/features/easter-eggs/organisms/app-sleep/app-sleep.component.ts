import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { EasterEggService } from '@core/services/easter-egg.service';
import { LogoComponent } from '@shared/atoms/logo/logo.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { APP_SLEEPER_SIZE } from '@core/consts/easter-egg.consts';
import { SLEEP_LABELS } from '@features/easter-eggs/mapping/easter-eggs.label-map';

/**
 * Organism · the app falls asleep (easter egg): after two minutes with no input a big logo in a nightcap rolls in from the right
 * edge to the bottom right corner and naps there, its head on a message that is still typing, a little moon beside it.
 * Nothing else changes, so the app stays readable. A shake of the mouse, a key or a click on the logo wakes it: it startles,
 * says it has to go and rolls out past the right edge. Only the logo takes clicks; everywhere else they go through.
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
  public readonly labels = SLEEP_LABELS;
  public readonly sleeperSize = APP_SLEEPER_SIZE;

  constructor() {
    const stopWatching = this.easterEggs.watchIdle();
    inject(DestroyRef).onDestroy(stopWatching);
  }
}
