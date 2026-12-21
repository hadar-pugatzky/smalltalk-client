import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AlertRule } from '@core/types/alert-rules.types';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { SwitchComponent } from '@shared/atoms/switch/switch.component';
import { SearchChipsComponent } from '@shared/molecules/search-chips/search-chips.component';
import { ALERT_RULES_LABELS } from '@features/alerts/mapping/alerts.label-map';

/** Molecule · one alert rule: what it looks for, who created it and when; who gets it is in the form */
@Component({
  selector: 'app-alert-rule-card',
  standalone: true,
  imports: [DatePipe, AppStackComponent, IconComponent, SearchChipsComponent, SwitchComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './alert-rule-card.component.scss',
  templateUrl: './alert-rule-card.component.html',
})
export class AlertRuleCardComponent {
  public readonly $rule = input.required<AlertRule>({ alias: 'rule' });
  public readonly $appName = input('', { alias: 'appName' });
  public readonly $isEditable = input(false, { alias: 'isEditable' });
  public readonly $isDeletable = input(false, { alias: 'isDeletable' });
  public readonly toggled = output<boolean>();
  /** to edit it, or only to see how it is built */
  public readonly opened = output<void>();
  public readonly deleted = output<void>();
  public readonly labels = ALERT_RULES_LABELS;
  public readonly $isConfirming = signal(false);
  public readonly $openLabel = computed(() => (this.$isEditable() ? this.labels.editTitle : this.labels.viewTitle));
  public readonly $destinations = computed(() => {
    const { isSendMail, isSendIjump } = this.$rule();
    return [...(isSendMail ? [this.labels.mail] : []), ...(isSendIjump ? [this.labels.ijump] : [])];
  });
}
