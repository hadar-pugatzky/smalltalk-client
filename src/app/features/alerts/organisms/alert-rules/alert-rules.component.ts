import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { isTextMatch } from '@core/domain/alerts.util';
import { AlertRulesStore } from '@core/state/alert-rules.store';
import { AppStore } from '@core/state/app.store';
import { AppsStore } from '@core/state/apps.store';
import { AlertRuleCardComponent } from '@features/alerts/molecules/alert-rule-card/alert-rule-card.component';
import { AlertSkeletonComponent } from '@features/alerts/molecules/alert-skeleton/alert-skeleton.component';
import { AlertsEmptyComponent } from '@features/alerts/molecules/alerts-empty/alerts-empty.component';
import { AlertsFilterComponent } from '@features/alerts/molecules/alerts-filter/alerts-filter.component';
import { ALERT_RULES_LABELS, ALERTS_FILTER_LABELS, ALERTS_LABELS } from '@features/alerts/mapping/alerts.label-map';

/** Organism · managing the alert rules: every one the user created, is an editor of or is alerted by */
@Component({
  selector: 'app-alert-rules',
  standalone: true,
  imports: [AlertRuleCardComponent, AlertSkeletonComponent, AlertsFilterComponent, AlertsEmptyComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './alert-rules.component.scss',
  templateUrl: './alert-rules.component.html',
})
export class AlertRulesComponent {
  private readonly _store = inject(AppStore);
  public readonly alertRulesStore = inject(AlertRulesStore);
  public readonly appsStore = inject(AppsStore);
  public readonly labels = ALERT_RULES_LABELS;
  public readonly filterLabels = ALERTS_FILTER_LABELS;
  public readonly emptyLabels = ALERTS_LABELS;
  public readonly $searchTerm = signal('');
  /** by the alert's name or who created it */
  public readonly $rules = computed(() =>
    this.alertRulesStore
      .rules()
      .filter((rule) => isTextMatch(this.$searchTerm(), [rule.name, rule.creatorName, rule.createdBy])),
  );
  public readonly $isFailed = computed(() => typeof this.alertRulesStore.callState() === 'object');
  public readonly $isLoading = computed(() => this.alertRulesStore.callState() !== 'loaded' && !this.$isFailed());

  constructor() {
    void this.alertRulesStore.load();
  }

  /** `null`: a new rule */
  public open(alertRuleId: string | null): void {
    this._store.dispatch({ type: 'SET', alertsView: 'form', alertRuleId });
  }
}
