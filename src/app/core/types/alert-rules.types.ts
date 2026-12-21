import { ComplexCondition } from './complex-search-api.types';
import { QueryGroup } from './query.types';

/** An alert rule as `GET /alert-rule` returns it. */
export type AlertRuleDto = {
  _id: string;
  name: string;
  application_id: string;
  query: ComplexCondition;
  created_by: string;
  /** emails of who is alerted, without the signed-in user */
  users: string[];
  editor_user_mails: string[];
  is_send_mail: boolean;
  is_send_ijump: boolean;
  is_active?: boolean;
  creatorFullName?: string;
  createdAt: string;
};

/** The body of `POST /alert-rule/create`; `PUT /alert-rule/edit` adds the rule's `_id`. */
export type AlertRuleFieldsDto = {
  name: string;
  chatApp: string;
  query: ComplexCondition;
  users: string[];
  editors: string[];
  isSendMail: boolean;
};

/** What the user fills in. */
export type AlertRuleFields = {
  name: string;
  appId: string;
  tree: QueryGroup;
  /** emails of who else is alerted */
  recipients: string[];
  /** emails of who else may change the rule */
  editors: string[];
  isSendMail: boolean;
};

/** What the user wants to be alerted on. */
export type AlertRule = AlertRuleFields & {
  id: string;
  createdBy: string;
  creatorName: string;
  createdAt: string;
  /** set outside this app: no endpoint changes it */
  isSendIjump: boolean;
  /** off: the alert service skips the rule */
  isActive: boolean;
};

export type AlertRuleSaveResult = 'saved' | 'nameTaken' | 'failed';
