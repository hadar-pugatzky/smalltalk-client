import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ALERTS_LABELS } from '@features/alerts/mapping/alerts.label-map';
import { AlertFolder } from '@features/alerts/types/alert-folder.types';

/** Molecule · the alert names, like folders in email: how many messages in each are not seen, or all of them once seen */
@Component({
  selector: 'app-alert-folders',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './alert-folders.component.scss',
  templateUrl: './alert-folders.component.html',
})
export class AlertFoldersComponent {
  public readonly $folders = input.required<AlertFolder[]>({ alias: 'folders' });
  public readonly $selected = input<string | null>(null, { alias: 'selected' });
  public readonly picked = output<string | null>();
  public readonly labels = ALERTS_LABELS;
}
