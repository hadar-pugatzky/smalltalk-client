import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ALERTS_FILTER_LABELS } from '@features/alerts/mapping/alerts.label-map';

/** Molecule · the search line on top of a list of alerts: by alert name or user */
@Component({
  selector: 'app-alerts-filter',
  standalone: true,
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './alerts-filter.component.scss',
  templateUrl: './alerts-filter.component.html',
})
export class AlertsFilterComponent {
  public readonly $searchTerm = model('', { alias: 'searchTerm' });
  public readonly labels = ALERTS_FILTER_LABELS;
}
