import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { AlertRulesStore } from '@core/state/alert-rules.store';
import { AlertsStore } from '@core/state/alerts.store';
import { AppStore } from '@core/state/app.store';
import { AlertsView } from '@core/types/app.types';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AlertSkeletonComponent } from '@features/alerts/molecules/alert-skeleton/alert-skeleton.component';
import { AlertListComponent } from '@features/alerts/organisms/alert-list/alert-list.component';
import { AlertRuleFormComponent } from '@features/alerts/organisms/alert-rule-form/alert-rule-form.component';
import { AlertRulesComponent } from '@features/alerts/organisms/alert-rules/alert-rules.component';
import { ALERT_RULES_LABELS } from '@features/alerts/mapping/alerts.label-map';

/** Page · Alerts: the messages that matched the user's alert rules, and managing those rules */
@Component({
  selector: 'app-alerts-page',
  standalone: true,
  imports: [IconComponent, AlertSkeletonComponent, AlertListComponent, AlertRulesComponent, AlertRuleFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './alerts-page.component.scss',
  templateUrl: './alerts-page.component.html',
})
export class AlertsPageComponent {
  private readonly _store = inject(AppStore);
  private readonly _alertRulesStore = inject(AlertRulesStore);
  public readonly alertsStore = inject(AlertsStore);
  public readonly labels = ALERT_RULES_LABELS;
  public readonly $view = computed(() => this._store.$state().alertsView);
  public readonly $ruleId = computed(() => this._store.$state().alertRuleId);
  /** the opened rule; none while it loads, or when it is not in the user's list */
  public readonly $rule = computed(() => this._alertRulesStore.rules().find(({ id }) => id === this.$ruleId()) ?? null);
  public readonly $isReadOnly = computed(() => {
    const rule = this.$rule();
    return !!rule && !this._alertRulesStore.canEdit(rule);
  });
  public readonly $isRuleLoading = computed(() =>
    ['init', 'loading'].includes(this._alertRulesStore.callState() as string),
  );

  constructor() {
    /* a link straight to the form: the rule itself, and the colleagues to suggest */
    effect(() => {
      if (this.$view() === 'form') {
        untracked(() => {
          if (this._alertRulesStore.callState() !== 'loaded') {
            void this._alertRulesStore.load();
          }
        });
      }
    });
  }

  public show(alertsView: AlertsView): void {
    this._store.dispatch({ type: 'SET', alertsView, alertRuleId: null });
  }
}
