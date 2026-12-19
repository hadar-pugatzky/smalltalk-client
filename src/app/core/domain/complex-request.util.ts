import { CAPSULE_PREFIX } from '../consts/capsules.consts';
import { OPEN_RANGE_END, OPEN_RANGE_START } from '../consts/search.consts';
import { DateRange } from '../types/chat.types';
import {
  ComplexCondition,
  ContactChip,
  ContactCondition,
  ContactRecursiveQuery,
  SearchWord,
  TermRecursiveQuery,
} from '../types/complex-search-api.types';
import { Query, QueryCondition, QueryGroup, QueryNode } from '../types/query.types';
import { Capsules, capsuleTokenId, isCapsuleToken } from './capsules.util';
import { knownChat } from './chat-lookup.util';
import { windowParams } from './day-label.util';
import { knownPeople, knownPerson } from './people-lookup.util';
import { newCondition, newGroup } from './query.engine';

/* A query tree as the server's complex search can run it. */

/** A capsule becomes its words. One that is not loaded keeps its token, which no message contains. */
const expandWord = (word: string): string[] => {
  const words = isCapsuleToken(word) ? (Capsules.get(capsuleTokenId(word))?.words ?? []) : [];
  return words.length ? words : [word];
};

function runnableContent(condition: QueryCondition): QueryCondition | null {
  const words = condition.words.map((word) => word.trim()).filter(Boolean);
  if (!words.length) {
    return null;
  }
  /* `שולח:דנה` in the top bar: messages from the people with that name */
  const senderIds =
    condition.fieldKey === 'sender'
      ? Object.values(knownPeople())
          .filter((person) => words.some((word) => person.name.toLowerCase().includes(word.toLowerCase())))
          .map((person) => person.id)
      : [];
  if (senderIds.length) {
    return {
      ...newCondition('sender'),
      operator: condition.operator === 'none' ? 'isNot' : 'isOneOf',
      values: senderIds,
    };
  }
  /* a capsule is one item that hits on any of its words, so "all" turns into "any" */
  const isAll = condition.operator === 'all' && !words.some(isCapsuleToken);
  return {
    ...newCondition('content'),
    operator: condition.operator === 'none' ? 'none' : isAll ? 'all' : 'any',
    words: words.flatMap(expandWord).map((word) => word.trim()),
  };
}

function runnableCondition(condition: QueryCondition): QueryCondition | null {
  if (condition.field === 'content') {
    return runnableContent(condition);
  }
  return ['sender', 'chat'].includes(condition.field) && condition.values.length ? condition : null;
}

/** The tree without what the server cannot search (files, dates, empty conditions); `null` when nothing is left. */
export function runnableTree(node: QueryNode): QueryNode | null {
  if (node.type === 'cond') {
    return runnableCondition(node);
  }
  const children = node.children.flatMap((child) => runnableTree(child) ?? []);
  return children.length ? { ...node, children } : null;
}

/** The query's tree and its picked contacts and rooms, as one runnable tree. */
export function runnableQuery(query: Query): QueryGroup | null {
  const picked = (field: 'sender' | 'chat', values: string[]): QueryNode[] =>
    values.length ? [{ ...newCondition(field), operator: 'isOneOf', values }] : [];
  const tree = runnableTree(query.tree);
  const children = [
    ...(tree ? [tree] : []),
    ...picked('sender', query.contacts ?? []),
    ...picked('chat', query.rooms ?? []),
  ];
  return children.length ? { ...newGroup('AND'), children } : null;
}

const WORD_OPERATORS: Record<string, SearchWord['operator']> = { all: 'must', any: 'optional', none: 'mustNot' };

function toContactCondition(condition: QueryCondition): ContactCondition {
  const nameOf = (id: string): string => knownPerson(id)?.name ?? knownChat(id)?.title ?? '';
  const chips = (field: string): ContactChip[] =>
    condition.field === field
      ? condition.values.map((id) => ({
          id,
          value: nameOf(id),
          operator: condition.operator === 'isNot' ? 'mustNot' : 'optional',
        }))
      : [];
  const words = condition.words.map((value): SearchWord => ({ value, operator: WORD_OPERATORS[condition.operator] }));
  return {
    contactIds: chips('sender'),
    chatRoomIds: chips('chat'),
    condition: { logic: 'and', query: condition.field === 'content' ? [{ words }] : [] },
  };
}

const toRecursive = (group: QueryGroup): ContactRecursiveQuery => ({
  logic: group.operator === 'OR' ? 'or' : 'and',
  query: group.children.map((child) => (child.type === 'group' ? toRecursive(child) : toContactCondition(child))),
});

/** A runnable tree as the request's query. "Sender" means the messages that person sent, hence `oneWay`. */
export const toComplexCondition = (tree: QueryGroup): ComplexCondition => ({
  oneWay: true,
  recursiveQuery: toRecursive(tree),
});

/** Words that are exactly one capsule's words show as that capsule again. */
function collapseCapsule(words: string[]): string[] {
  const capsule =
    words.length > 1
      ? Capsules.all.find(
          (candidate) =>
            candidate.words.length === words.length && candidate.words.every((word) => words.includes(word.trim())),
        )
      : undefined;
  return capsule ? [CAPSULE_PREFIX + capsule.id] : words;
}

const groupOf = (logic: 'and' | 'or', children: QueryNode[]): QueryNode =>
  children.length === 1 ? children[0] : { ...newGroup(logic === 'or' ? 'OR' : 'AND'), children };

/** One list of words: each operator in use becomes a condition. `optional` words only count without a `must`. */
function wordConditions(words: SearchWord[]): QueryNode[] {
  const of = (operator: SearchWord['operator']): string[] =>
    words.filter((word) => word.operator === operator).map((word) => word.value);
  const condition = (operator: string, values: string[]): QueryNode[] =>
    values.length ? [{ ...newCondition('content'), operator, words: values }] : [];
  return [
    ...condition('all', of('must')),
    ...(of('must').length ? [] : condition('any', collapseCapsule(of('optional')))),
    ...condition('none', of('mustNot')),
  ];
}

function fromTerms({ logic, query }: TermRecursiveQuery): QueryNode[] {
  const children = query.map((item) => ('words' in item ? wordConditions(item.words) : fromTerms(item)));
  return logic === 'or' && children.length > 1
    ? [
        groupOf(
          'or',
          children.filter((nodes) => nodes.length).map((nodes) => groupOf('and', nodes)),
        ),
      ]
    : children.flat();
}

function fromContactCondition({ contactIds, chatRoomIds, condition }: ContactCondition): QueryNode[] {
  const chips = (field: string, list: ContactChip[]): QueryNode[] =>
    (['optional', 'mustNot'] as const).flatMap((operator) => {
      const values = list.filter((chip) => chip.operator === operator).map((chip) => chip.id);
      return values.length
        ? [{ ...newCondition(field), operator: operator === 'mustNot' ? 'isNot' : 'isOneOf', values }]
        : [];
    });
  return [...chips('sender', contactIds), ...chips('chat', chatRoomIds), ...fromTerms(condition)];
}

const fromRecursive = ({ logic, query }: ContactRecursiveQuery): QueryGroup => ({
  ...newGroup(logic === 'or' ? 'OR' : 'AND'),
  children: query.flatMap((item): QueryNode[] => {
    if ('logic' in item) {
      return [fromRecursive(item)];
    }
    const nodes = fromContactCondition(item);
    return nodes.length ? [groupOf('and', nodes)] : [];
  }),
});

/** The request's query as the tree the query builder edits. */
export const fromComplexCondition = ({ recursiveQuery }: ComplexCondition): QueryGroup => fromRecursive(recursiveQuery);

/** The range as the request's `[from, to]`; an open end gets a far date, because both are required. */
export function toDateRange(range: DateRange): [string, string] {
  const { fromDatetime, toDatetime } = windowParams(range);
  return [fromDatetime ?? OPEN_RANGE_START, toDatetime ?? OPEN_RANGE_END];
}
