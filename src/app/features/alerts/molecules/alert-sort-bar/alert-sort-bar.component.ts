import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ALERT_SORT_KEYS, DEFAULT_ALERT_SORT } from '@core/consts/alerts.consts';
import { AlertSort, AlertSortKey } from '@core/types/alerts.types';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ALERTS_LABELS } from '@features/alerts/mapping/alerts.label-map';

/** Molecule · the titles above the alert rows; a click sorts by that column, another one turns the order around */
@Component({
  selector: 'app-alert-sort-bar',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './alert-sort-bar.component.scss',
  templateUrl: './alert-sort-bar.component.html',
})
export class AlertSortBarComponent {
  public readonly $sort = input.required<AlertSort>({ alias: 'sort' });
  /** the rows show the alert's name */
  public readonly $isNamed = input(false, { alias: 'isNamed' });
  public readonly sorted = output<AlertSort>();
  public readonly labels = ALERTS_LABELS;
  public readonly $keys = computed(() => ALERT_SORT_KEYS.filter((key) => key !== 'alert' || this.$isNamed()));

  public sortBy(key: AlertSortKey): void {
    const { key: currentKey, isDescending } = this.$sort();
    this.sorted.emit({
      key,
      isDescending: key === currentKey ? !isDescending : key === DEFAULT_ALERT_SORT.key,
    });
  }
}
