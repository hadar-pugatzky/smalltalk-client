import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';

/** Molecule · what a list shows when it has nothing: why, and what to do about it */
@Component({
  selector: 'app-alerts-empty',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './alerts-empty.component.scss',
  templateUrl: './alerts-empty.component.html',
})
export class AlertsEmptyComponent {
  public readonly $icon = input('bell', { alias: 'icon' });
  public readonly $title = input.required<string>({ alias: 'title' });
  public readonly $text = input('', { alias: 'text' });
  public readonly $action = input('', { alias: 'action' });
  public readonly picked = output<void>();
}
