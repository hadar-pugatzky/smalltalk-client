import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/** Atom · small (i) with a hover tip, used in section headers */
@Component({
  selector: 'app-sec-info',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './sec-info.component.scss',
  templateUrl: './sec-info.component.html',
})
export class SecInfoComponent {
  public readonly $tip = input('', { alias: 'tip' });
}
