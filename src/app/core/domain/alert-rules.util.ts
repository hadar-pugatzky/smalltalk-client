import { AlertRule, AlertRuleDto, AlertRuleFields, AlertRuleFieldsDto } from '../types/alert-rules.types';
import { QueryGroup, QueryNode } from '../types/query.types';
import { fromComplexCondition, runnableTree, toComplexCondition } from './complex-request.util';
import { newGroup } from './query.engine';

export const toAlertRule = (rule: AlertRuleDto): AlertRule => ({
  id: rule._id,
  name: rule.name,
  appId: rule.application_id,
  tree: fromComplexCondition(rule.query),
  recipients: rule.users,
  editors: rule.editor_user_mails,
  isSendMail: rule.is_send_mail,
  isSendIjump: rule.is_send_ijump,
  /* a rule written before there was a switch is on */
  isActive: rule.is_active ?? true,
  createdBy: rule.created_by,
  creatorName: rule.creatorFullName || rule.created_by.split('@')[0],
  createdAt: rule.createdAt,
});

export const toAlertRuleFields = ({ appId, tree, recipients, ...fields }: AlertRuleFields): AlertRuleFieldsDto => ({
  ...fields,
  chatApp: appId,
  query: toComplexCondition((runnableTree(tree) as QueryGroup | null) ?? newGroup('AND')),
  users: recipients,
});

/** A stored rule as the body of `edit`, unchanged. */
export const toEditFields = (rule: AlertRuleDto): AlertRuleFieldsDto => ({
  name: rule.name,
  chatApp: rule.application_id,
  query: rule.query,
  users: rule.users,
  editors: rule.editor_user_mails,
  isSendMail: rule.is_send_mail,
});

/** The conditions without the people and chats they name: those belong to one app. */
export const withoutAppValues = (tree: QueryGroup): QueryGroup => {
  const clean = (node: QueryNode): QueryNode =>
    node.type === 'group'
      ? withoutAppValues(node)
      : ['sender', 'chat'].includes(node.field)
        ? { ...node, values: [] }
        : node;
  return { ...tree, children: tree.children.map(clean) };
};
