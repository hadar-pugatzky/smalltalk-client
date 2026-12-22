import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { withoutAppValues } from '@core/domain/alert-rules.util';
import { runnableTree } from '@core/domain/complex-request.util';
import { defaultQuery, treeAdd, treeRemove, treeUpdate } from '@core/domain/query.engine';
import { AlertRulesStore } from '@core/state/alert-rules.store';
import { AppStore } from '@core/state/app.store';
import { AppsStore } from '@core/state/apps.store';
import { AlertRule, AlertRuleSaveResult } from '@core/types/alert-rules.types';
import { QueryGroup } from '@core/types/query.types';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { SwitchComponent } from '@shared/atoms/switch/switch.component';
import { AppSelectComponent } from '@shared/molecules/app-select/app-select.component';
import { BracketGroupComponent } from '@features/complex-search/organisms/query-builder/bracket-group.component';
import { TreeOperator } from '@features/complex-search/types/query-builder.types';
import { EmailChipsComponent } from '@features/alerts/molecules/email-chips/email-chips.component';
import { ALERT_RULE_FORM_LABELS, ALERT_RULES_LABELS } from '@features/alerts/mapping/alerts.label-map';

/** Organism · creating or editing one alert rule, in the complex search's look; a rule the user may not change shows as read-only text */
@Component({
  selector: 'app-alert-rule-form',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    AppStackComponent,
    IconComponent,
    SwitchComponent,
    AppSelectComponent,
    BracketGroupComponent,
    EmailChipsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './alert-rule-form.component.scss',
  templateUrl: './alert-rule-form.component.html',
})
export class AlertRuleFormComponent implements OnInit {
  private readonly _store = inject(AppStore);
  public readonly alertRulesStore = inject(AlertRulesStore);
  public readonly appsStore = inject(AppsStore);
  /** `null` for a new rule; read once, the form then holds its own copy */
  public readonly $rule = input<AlertRule | null>(null, { alias: 'rule' });
  /** the user is only alerted by the rule: they see how it is built, and change nothing */
  public readonly $isReadOnly = input(false, { alias: 'isReadOnly' });
  public readonly labels = ALERT_RULE_FORM_LABELS;
  public readonly rulesLabels = ALERT_RULES_LABELS;
  public readonly $name = signal('');
  public readonly $appId = signal('none');
  public readonly $tree = signal<QueryGroup>(defaultQuery('none').tree);
  public readonly $recipients = signal<string[]>([]);
  public readonly $editors = signal<string[]>([]);
  public readonly $isSendMail = signal(false);
  public readonly $isSaving = signal(false);
  /** where a read-only rule is sent besides the app */
  public readonly $destinations = computed(() => {
    const rule = this.$rule();
    return rule
      ? [...(rule.isSendMail ? [this.rulesLabels.mail] : []), ...(rule.isSendIjump ? [this.rulesLabels.ijump] : [])]
      : [];
  });
  /** problems show only once the user tried to save */
  public readonly $isChecked = signal(false);
  private readonly _$result = signal<AlertRuleSaveResult | null>(null);
  /** received alerts know their rule by its name only */
  public readonly $isRenamed = computed(() => {
    const rule = this.$rule();
    return !!rule && !!this.$name().trim() && this.$name().trim() !== rule.name;
  });
  public readonly $problem = computed(() => {
    if (this._$result() === 'nameTaken') {
      return this.labels.nameTaken;
    }
    if (this._$result() === 'failed') {
      return this.labels.failed;
    }
    return this.$isChecked() ? this._$missing() : '';
  });
  private readonly _$missing = computed(() => {
    if (!this.$name().trim()) {
      return this.labels.nameMissing;
    }
    if (this.$appId() === 'none') {
      return this.labels.appMissing;
    }
    return runnableTree(this.$tree()) ? '' : this.labels.conditionsMissing;
  });

  public ngOnInit(): void {
    const rule = this.$rule();
    if (rule) {
      this.$name.set(rule.name);
      this.$tree.set(rule.tree);
      this.$recipients.set(rule.recipients);
      this.$editors.set(rule.editors);
      this.$isSendMail.set(rule.isSendMail);
    }
    this._setApp(rule?.appId ?? this._store.$state().appId);
  }

  public setName(name: string): void {
    this.$name.set(name);
    this._$result.set(null);
  }

  public changeApp(appId: string): void {
    if (appId !== this.$appId()) {
      this.$tree.update(withoutAppValues);
      this._setApp(appId);
    }
  }

  public apply(treeOperator: TreeOperator): void {
    this.$tree.update(
      (group) =>
        (treeOperator.kind === 'update'
          ? treeUpdate(group, treeOperator.id, treeOperator.patch)
          : treeOperator.kind === 'remove'
            ? treeRemove(group, treeOperator.id)
            : treeAdd(group, treeOperator.groupId, treeOperator.child)) as QueryGroup,
    );
  }

  public async save(): Promise<void> {
    this.$isChecked.set(true);
    this._$result.set(null);
    if (this.$isReadOnly() || this._$missing() || this.$isSaving()) {
      return;
    }
    this.$isSaving.set(true);
    const ruleId = this.$rule()?.id ?? null;
    const result = await this.alertRulesStore.save(ruleId, {
      name: this.$name().trim(),
      appId: this.$appId(),
      tree: this.$tree(),
      recipients: this.$recipients(),
      editors: this.$editors(),
      isSendMail: this.$isSendMail(),
    });
    this.$isSaving.set(false);
    this._$result.set(result);
    if (result === 'saved') {
      this._store.push(ruleId ? this.labels.updated : this.labels.created, 'bell');
      this.close();
    }
  }

  public close(): void {
    this._store.dispatch({ type: 'SET', alertsView: 'rules', alertRuleId: null });
  }

  private _setApp(appId: string): void {
    this.$appId.set(appId);
    if (appId !== 'none') {
      void this.alertRulesStore.loadChats(appId);
    }
  }
}
