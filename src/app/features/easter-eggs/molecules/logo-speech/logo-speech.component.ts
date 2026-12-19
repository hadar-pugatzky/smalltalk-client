import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { EasterEggService } from '@core/services/easter-egg.service';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';

/** Molecule · the logo's speech bubble (double-click easter egg): WhatsApp "typing" dots, then the line. Fixed to the left of `anchor`. */
@Component({
  selector: 'app-logo-speech',
  standalone: true,
  imports: [PortalDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './logo-speech.component.scss',
  templateUrl: './logo-speech.component.html',
})
export class LogoSpeechComponent {
  public readonly $anchor = input.required<HTMLElement>({ alias: 'anchor' });
  public readonly easterEggs = inject(EasterEggService);
  /** Read when a line starts; the logo does not move while the bubble shows. */
  public readonly $position = computed(() => {
    if (!this.easterEggs.$logoSpeech()) {
      return null;
    }
    const rect = this.$anchor().getBoundingClientRect();
    return { top: rect.top + 4, right: window.innerWidth - rect.left + 8 };
  });
}
