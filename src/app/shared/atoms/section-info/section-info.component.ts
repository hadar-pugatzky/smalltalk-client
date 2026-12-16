import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/** Atom · small (i) with a hover tip, used in section headers */
@Component({
  selector: 'app-section-info',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './section-info.component.scss',
  templateUrl: './section-info.component.html',
})
export class SectionInfoComponent {
  public readonly $tip = input('', { alias: 'tip' });
}
