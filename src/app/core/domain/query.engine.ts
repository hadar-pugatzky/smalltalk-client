import { corpus } from '../data/corpus.db';
import { knownPeople, knownPerson } from './people-lookup.util';
import { appHas } from './app-scope.util';
import { Capsules, capsuleTokenId, isCapsuleToken } from './capsules.util';
import { Chat, ChatSummary, Message } from '../types/chat.types';
import { CAPSULE_PREFIX } from '../consts/capsules.consts';
import { indexesOf, scanTo } from './text-scan.util';
import {
  FIELDS,
  KINDS,
  LANGUAGES,
  NATURAL_LANGUAGE_AND,
  NATURAL_LANGUAGE_FIELDS,
  NATURAL_LANGUAGE_NOT,
  NATURAL_LANGUAGE_OR,
} from '../consts/query.consts';
import {
  ChatGroup,
  ExpressionToken,
  HighlightSegment,
  MatchRecord,
  NaturalLanguageParse,
  NaturalLanguageTerm,
  QueryCondition,
  QueryGroup,
  QueryNode,
  Query,
  RanQuery,
} from '../types/query.types';

const _idCounter = { count: 0 };
export const nextId = (prefix: string) => prefix + ++_idCounter.count;
export const newCondition = (field = 'content'): QueryCondition => ({
  id: nextId('c'),
  type: 'cond',
  field,
  operator: FIELDS[field].operators[0],
  words: [],
  values: [],
  from: '',
  to: '',
  kind: 'image',
});
export const newGroup = (operator: 'AND' | 'OR' = 'AND'): QueryGroup => ({
  id: nextId('g'),
  type: 'group',
  operator,
  children: [newCondition()],
});

/* ---------- tree helpers ---------- */
export function treeRemove(node: QueryNode, id: string): QueryNode {
  if (node.type !== 'group') {
    return node;
  }
  return {
    ...node,
    children: node.children.filter((queryNode) => queryNode.id !== id).map((queryNode) => treeRemove(queryNode, id)),
  };
}
export function treeUpdate(node: QueryNode, id: string, patch: any): QueryNode {
  if (node.id === id) {
    return { ...node, ...patch };
  }
  if (node.type === 'group') {
    return { ...node, children: node.children.map((queryNode) => treeUpdate(queryNode, id, patch)) };
  }
  return node;
}
export function treeAdd(node: QueryNode, groupId: string, child: QueryNode): QueryNode {
  if (node.id === groupId && node.type === 'group') {
    return { ...node, children: [...node.children, child] };
  }
  if (node.type === 'group') {
    return { ...node, children: node.children.map((queryNode) => treeAdd(queryNode, groupId, child)) };
  }
  return node;
}
export function countConditions(node: QueryNode): number {
  if (node.type !== 'group') {
    return 1;
  }
  return node.children.reduce((total, queryNode) => total + countConditions(queryNode), 0);
}

/* ---------- evaluation ---------- */
export function conditionTerms(condition: QueryCondition): string[] {
  if (condition.field !== 'content') {
    return [];
  }
  const out: string[] = [];
  condition.words.filter(Boolean).forEach((chipWord) => {
    if (isCapsuleToken(chipWord)) {
      const capsule = Capsules.get(capsuleTokenId(chipWord));
      if (capsule) {
        capsule.words.forEach((word) => out.push(word));
      }
    } else {
      out.push(chipWord);
    }
  });
  return out;
}
export function treeCapsules(node: QueryNode, out: string[] = []): string[] {
  if (node.type === 'group') {
    node.children.forEach((queryNode) => treeCapsules(queryNode, out));
    return out;
  }
  if (node.field === 'content' && node.operator !== 'none') {
    (node.words || []).forEach((word) => {
      if (isCapsuleToken(word) && !out.includes(capsuleTokenId(word))) {
        out.push(capsuleTokenId(word));
      }
    });
  }
  return out;
}
export function allTerms(node: QueryNode, out: string[] = []): string[] {
  if (node.type === 'group') {
    node.children.forEach((queryNode) => allTerms(queryNode, out));
    return out;
  }
  if (node.field === 'content' && node.operator !== 'none') {
    conditionTerms(node).forEach((word) => {
      if (!out.includes(word)) {
        out.push(word);
      }
    });
  }
  return out;
}
export function conditionIsEmpty(condition: QueryCondition): boolean {
  if (condition.field === 'content') {
    return condition.words.filter(Boolean).length === 0;
  }
  if (condition.field === 'attachment') {
    return false;
  }
  if (condition.field === 'date') {
    return !(condition.from || condition.to);
  }
  return condition.values.length === 0;
}
function evaluateCondition(condition: QueryCondition, matchRecord: MatchRecord): boolean {
  if (conditionIsEmpty(condition)) {
    return true;
  }
  const haystack = (
    condition.fieldKey
      ? fieldHaystack(matchRecord.message, condition.fieldKey, matchRecord.chat)
      : [
          matchRecord.message.text,
          matchRecord.message.voiceTranscriptText,
          matchRecord.message.fileContent && matchRecord.message.fileContent.text,
          matchRecord.message.stickerText,
        ]
          .filter(Boolean)
          .join(' ')
  ).toLowerCase();
  switch (condition.field) {
    case 'content': {
      /* a capsule is one item: it hits when ANY of its words is present */
      const has = (word: string) =>
        isCapsuleToken(word) ? Capsules.hit(capsuleTokenId(word), haystack) : haystack.includes(word.toLowerCase());
      const words = condition.words.filter(Boolean);
      if (condition.operator === 'all' && !words.some(isCapsuleToken)) {
        return words.every(has);
      }
      if (condition.operator === 'any' || condition.operator === 'all') {
        return words.some(has);
      }
      if (condition.operator === 'none') {
        return !words.some(has);
      }
      if (condition.operator === 'phrase') {
        return words.some(has);
      }
      return true;
    }
    case 'sender': {
      const isHit = condition.values.includes(matchRecord.message.sender);
      return condition.operator === 'isNot' ? !isHit : isHit;
    }
    case 'chat': {
      const isHit = condition.values.includes(matchRecord.chat.id);
      return condition.operator === 'isNot' ? !isHit : isHit;
    }
    case 'attachment': {
      const attachment = matchRecord.message.attach;
      if (condition.operator === 'hasAny') {
        return !!attachment;
      }
      if (condition.operator === 'hasNone') {
        return !attachment;
      }
      if (condition.operator === 'kindIs') {
        return !!attachment && attachment.kind === condition.kind;
      }
      return true;
    }
    case 'language': {
      const language = matchRecord.message.language || 'he';
      const isHit = condition.values.includes(language);
      return condition.operator === 'isNot' ? !isHit : isHit;
    }
    case 'date':
      return true; // mock corpus has no absolute dates
    default:
      return true;
  }
}
export function evaluateNode(node: QueryNode, matchRecord: MatchRecord): boolean {
  if (node.type === 'cond') {
    return evaluateCondition(node, matchRecord);
  }
  const children = node.children;
  if (children.length === 0) {
    return true;
  }
  return node.operator === 'AND'
    ? children.every((queryNode) => evaluateNode(queryNode, matchRecord))
    : children.some((queryNode) => evaluateNode(queryNode, matchRecord));
}
/* ---------- expression string ---------- */
export function expressionTokens(node: QueryNode, out: ExpressionToken[] = [], depth = 0): ExpressionToken[] {
  if (node.type === 'cond') {
    if (conditionIsEmpty(node)) {
      out.push({ text: '…', className: 'expression-dim' });
      return out;
    }
    const field = FIELDS[node.field];
    if (node.field === 'content') {
      const join = node.operator === 'all' ? ' AND ' : ' OR ';
      if (node.operator === 'none') {
        out.push({ text: 'NOT', className: 'expression-not' });
      }
      out.push({ text: '(', className: 'expression-parenthesis' });
      node.words.filter(Boolean).forEach((word, index) => {
        if (index) {
          out.push({ text: join.trim(), className: 'expression-operator' });
        }
        if (isCapsuleToken(word)) {
          const capsule = Capsules.get(capsuleTokenId(word));
          out.push({ text: '#' + (capsule ? capsule.name : '?'), className: 'expression-term expression-capsule' });
          return;
        }
        out.push({ text: node.operator === 'phrase' ? `"${word}"` : word, className: 'expression-term' });
      });
      out.push({ text: ')', className: 'expression-parenthesis' });
      return out;
    }
    const values =
      node.field === 'sender'
        ? node.values.map((value) => knownPerson(value)?.name.split(' ')[0]).join('|')
        : node.field === 'chat'
          ? node.values.map((value) => corpus.chatById[value]?.title).join('|')
          : node.field === 'language'
            ? node.values.map((value) => LANGUAGES[value]).join('|')
            : node.field === 'attachment'
              ? node.operator === 'kindIs'
                ? KINDS[node.kind]
                : ''
              : '';
    if (node.operator === 'isNot' || node.operator === 'hasNone') {
      out.push({ text: 'NOT', className: 'expression-not' });
    }
    out.push({
      text:
        node.fieldKey && NATURAL_LANGUAGE_FIELDS[node.fieldKey]
          ? NATURAL_LANGUAGE_FIELDS[node.fieldKey].label
          : field.label,
      className: 'expression-field',
    });
    if (values) {
      out.push({ text: ':', className: 'expression-parenthesis' });
      out.push({ text: values, className: 'expression-term' });
    }
    return out;
  }
  out.push({ text: '(', className: 'expression-parenthesis' });
  node.children.forEach((queryNode, index) => {
    if (index) {
      out.push({ text: node.operator, className: 'expression-operator' });
    }
    expressionTokens(queryNode, out, depth + 1);
  });
  out.push({ text: ')', className: 'expression-parenthesis' });
  return out;
}
/* ---------- multi-term highlight segments (one color per term) ---------- */
export function multiHighlight(text: string, terms: string[]): HighlightSegment[] {
  if (!text) {
    return [];
  }
  if (!terms || !terms.length) {
    return [{ text: text }];
  }
  const hits: { start: number; end: number; termIndex: number }[] = [];
  const lower = text.toLowerCase();
  terms.forEach((term, termIndex) => {
    const lowerTerm = (term || '').toLowerCase();
    if (!lowerTerm) {
      return;
    }
    indexesOf(lower, lowerTerm).forEach((offset) =>
      hits.push({ start: offset, end: offset + lowerTerm.length, termIndex }),
    );
  });
  if (!hits.length) {
    return [{ text: text }];
  }
  hits.sort((first, second) => first.start - second.start || second.end - first.end);
  const merged = hits.reduce<typeof hits>((result, hit) => {
    if (hit.start >= (result.length ? result[result.length - 1].end : -1)) {
      result.push(hit);
    }
    return result;
  }, []);
  const out: HighlightSegment[] = [];
  const position = merged.reduce((at, hit) => {
    if (hit.start > at) {
      out.push({ text: text.slice(at, hit.start) });
    }
    out.push({ text: text.slice(hit.start, hit.end), term: hit.termIndex % 6 });
    return hit.end;
  }, 0);
  if (position < text.length) {
    out.push({ text: text.slice(position) });
  }
  return out;
}
/* @שם_משתמש → messages from that person (spaces in the name become _) */
export const personToken = (person: any): string => (person.baseName || person.name).trim().replace(/\s+/g, '_');
export function personByToken(token: string): any {
  const lowered = String(token || '').toLowerCase();
  return (
    Object.values(knownPeople()).find(
      (person: any) =>
        personToken(person).toLowerCase() === lowered ||
        person.id === lowered ||
        (person.originalBaseName && person.originalBaseName.trim().replace(/\s+/g, '_').toLowerCase() === lowered),
    ) || null
  );
}
export const naturalLanguageFieldOf = (key: string): string | null => {
  const lowered = String(key || '').toLowerCase();
  return (
    Object.keys(NATURAL_LANGUAGE_FIELDS).find((field) => NATURAL_LANGUAGE_FIELDS[field].aliases.includes(lowered)) ||
    null
  );
};
/* ":" under the caret (before the field's closing ":") → field suggestions */
export function fieldContextAt(text: string, caret: number) {
  const match = /(^|\s):([^\s:]*)$/.exec((text || '').slice(0, caret));
  if (!match) {
    return null;
  }
  const start = match.index + match[1].length;
  const end = scanTo(text, caret, /[\s:]/);
  return { query: match[2], start, end };
}
/* caret inside the value of a :field: token → { fieldKey, query, start, end } (start = value start) */
export function fieldValueContextAt(text: string, caret: number) {
  const match = /(^|\s):([^\s:]+):([^\s]*)$/.exec((text || '').slice(0, caret));
  if (!match) {
    return null;
  }
  const fieldKey = naturalLanguageFieldOf(match[2]);
  if (!fieldKey) {
    return null;
  }
  const start = caret - match[3].length;
  const end = scanTo(text, caret, /\s/);
  return { fieldKey, query: match[3], start, end };
}
/* value options for the fields that have a known vocabulary */
export function fieldValues(fieldKey: string, chats: Chat[], query: string): any[] | null {
  const needle = String(query || '')
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase();
  const all = fieldValueOptions(fieldKey, chats);
  if (!all) {
    return null;
  }
  const out = needle
    ? all
        .filter((option) => option.value.toLowerCase().includes(needle) || (option.tokenValue || '').includes(needle))
        .sort((first, second) => first.value.toLowerCase().indexOf(needle) - second.value.toLowerCase().indexOf(needle))
    : all.sort((first, second) => first.value.localeCompare(second.value, 'he'));
  return out.slice(0, 60);
}
function fieldValueOptions(fieldKey: string, chats: Chat[]): any[] | null {
  if (fieldKey === 'sender') {
    const seen = new Set<string>();
    chats.forEach((chat) =>
      chat.days.forEach((chatDay) => chatDay.msgs.forEach((message) => seen.add(message.sender))),
    );
    return [...seen]
      .map((id) => knownPerson(id))
      .filter(Boolean)
      .map((person) => ({
        value: person.name,
        subtitle: person.phone || '',
        person: person,
        tokenValue: personToken(person),
      }));
  } else if (fieldKey === 'chat') {
    return chats.map((chat) => ({ value: chat.title, subtitle: chat.app ? chat.app.name : '', chat: chat }));
  } else if (fieldKey === 'kind') {
    const has = new Set<string>();
    chats.forEach((chat) =>
      chat.days.forEach((chatDay) => chatDay.msgs.forEach((message) => message.attach && has.add(message.attach.kind))),
    );
    return Object.keys(KINDS)
      .filter((kind) => has.has(kind))
      .map((kind) => ({ value: KINDS[kind], subtitle: kind, tokenValue: kind }));
  } else if (fieldKey === 'fileName') {
    const out: any[] = [];
    const seen = new Set<string>();
    chats.forEach((chat) =>
      chat.days.forEach((chatDay) =>
        chatDay.msgs.forEach((message) => {
          if (message.attach && message.attach.name && !seen.has(message.attach.name)) {
            seen.add(message.attach.name);
            out.push({ value: message.attach.name, subtitle: chat.title });
          }
        }),
      ),
    );
    return out;
  }
  return null;
}
export function fieldSuggest(query: string): string[] {
  const needle = String(query || '').toLowerCase();
  return Object.keys(NATURAL_LANGUAGE_FIELDS).filter(
    (field) =>
      !needle ||
      NATURAL_LANGUAGE_FIELDS[field].label.toLowerCase().includes(needle) ||
      NATURAL_LANGUAGE_FIELDS[field].aliases.some((alias) => alias.toLowerCase().startsWith(needle)),
  );
}
function naturalLanguageFieldToken(word: string) {
  const match = /^:([^\s:]+):(.+)$/.exec(word);
  if (!match) {
    return null;
  }
  const fieldKey = naturalLanguageFieldOf(match[1]);
  if (!fieldKey) {
    return null;
  }
  const value = match[2]
    .replace(/^["“”']+|["“”']+$/g, '')
    .replace(/_/g, ' ')
    .trim();
  return value ? { fieldKey, value } : null;
}
/* the text a field term is matched against; no field ("core") = message body + file content + transcript only */
export function fieldHaystack(message: Message, fieldKey: string, chat?: ChatSummary): string {
  switch (fieldKey) {
    case 'text':
      return message.text || '';
    case 'fileContent':
      return [message.fileContent && message.fileContent.text, message.voiceTranscriptText].filter(Boolean).join(' ');
    case 'sender': {
      const person: any = knownPerson(message.sender);
      return person ? [person.name, person.baseName, person.originalBaseName].filter(Boolean).join(' ') : '';
    }
    case 'chat':
      return (chat && chat.title) || '';
    case 'fileName':
      return (message.attach && message.attach.name) || '';
    case 'kind':
      return message.attach
        ? message.attach.kind + ' ' + (KINDS[message.attach.kind] || '') + (message.attach.voice ? ' קולית voice' : '')
        : '';
    default:
      return [message.text, message.voiceTranscriptText, message.fileContent && message.fileContent.text]
        .filter(Boolean)
        .join(' ');
  }
}
function naturalLanguageKind(word: string): string {
  if (naturalLanguageFieldToken(word)) {
    return 'field';
  }
  if (/^@[^\s@]+$/.test(word) && personByToken(word.slice(1))) {
    return 'from';
  }
  if (/^#[^\s#]+$/.test(word) && Capsules.byName(word.slice(1))) {
    return 'cap';
  }
  const cleaned = word.replace(/^["“”'(]+|["“”',.!?)]+$/g, '').toLowerCase();
  if (NATURAL_LANGUAGE_OR.includes(cleaned)) {
    return 'or';
  }
  if (NATURAL_LANGUAGE_AND.includes(cleaned)) {
    return 'and';
  }
  if (NATURAL_LANGUAGE_NOT.includes(cleaned)) {
    return 'not';
  }
  return 'word';
}
/* tokens keep the raw text (for the highlighted overlay); pos/neg are the parsed terms */
export function parseNaturalLanguage(text: string): NaturalLanguageParse {
  const tokens = String(text || '')
    .split(/(\s+)/)
    .filter((part) => part !== '')
    .map((part) => (/^\s+$/.test(part) ? { text: part, kind: 'sp' } : { text: part, kind: naturalLanguageKind(part) }));
  /* an operator only counts as an operator between two terms */
  const real = tokens.filter((token) => token.kind !== 'sp');
  const isWordToken = (token: any) =>
    token && (token.kind === 'word' || token.kind === 'cap' || token.kind === 'from' || token.kind === 'field');
  real.forEach((token, index) => {
    if (isWordToken(token)) {
      return;
    }
    const previous = real[index - 1],
      next = real[index + 1];
    const isNoNext = !isWordToken(next) || (token.kind === 'not' && next.kind === 'cap');
    const isPreviousBad = !isWordToken(previous);
    if (token.kind === 'not' ? isNoNext : isPreviousBad || isNoNext) {
      token.kind = 'word';
    }
  });
  /* terms keep the connector that preceded them: “א או ב וגם ג” → א OR (ב AND ג) */
  const terms: NaturalLanguageTerm[] = [];
  const state: { connector: string | null; isNegated: boolean; currentWords: string[] } = {
    connector: null,
    isNegated: false,
    currentWords: [],
  };
  const push = (term: any) => {
    terms.push({
      ...term,
      connector: terms.length ? state.connector || 'and' : null,
      isNegated: state.isNegated,
      isMissing: false,
    });
    state.connector = null;
    state.isNegated = false;
  };
  const flush = () => {
    const phrase = state.currentWords.join(' ').trim();
    state.currentWords = [];
    if (phrase) {
      push({ word: phrase });
    }
  };
  tokens.forEach((token) => {
    if (token.kind === 'sp') {
      return;
    }
    if (token.kind === 'word') {
      state.currentWords.push(token.text);
      return;
    }
    if (token.kind === 'field') {
      flush();
      const fieldToken = naturalLanguageFieldToken(token.text)!;
      push({ word: fieldToken.value, fieldKey: fieldToken.fieldKey });
      return;
    }
    if (token.kind === 'from') {
      flush();
      const person = personByToken(token.text.slice(1));
      push({ word: person.name, from: person.id });
      return;
    }
    if (token.kind === 'cap') {
      flush();
      const capsule = Capsules.byName(token.text.slice(1))!;
      const isNegated = state.isNegated;
      state.isNegated = false;
      push({ word: capsule.name, capsule: capsule.id });
      if (isNegated) {
        terms[terms.length - 1].isNegated = false;
      }
      return;
    }
    flush();
    if (token.kind === 'not') {
      state.isNegated = true;
    } else {
      state.connector = token.kind;
    }
  });
  flush();
  const live = terms.filter((term) => !term.isMissing);
  const groups: NaturalLanguageTerm[][] = [];
  live.forEach((term) => {
    if (!groups.length || term.connector === 'or') {
      groups.push([term]);
    } else {
      groups[groups.length - 1].push(term);
    }
  });
  const positive: string[] = [];
  live
    .filter(
      (term) =>
        !term.isNegated &&
        !term.from &&
        (!term.fieldKey || ['text', 'fileContent', 'fileName'].includes(term.fieldKey)),
    )
    .forEach((term) => {
      if (term.capsule) {
        Capsules.get(term.capsule)!.words.forEach((word) => positive.push(word));
      } else {
        positive.push(term.word);
      }
    });
  const negated = live.filter((term) => term.isNegated && !term.from && !term.fieldKey).map((term) => term.word);
  const fields = terms.filter((term) => term.fieldKey);
  /* snippet source: only the fields the user scoped to (null = anywhere) */
  const SOURCE: Record<string, string[]> = { text: ['text'], fileContent: ['voiceTranscript', 'fileContent'] };
  const scoped = live.some((term) => !term.isNegated && !term.fieldKey && !term.from)
    ? []
    : [
        ...new Set(
          fields.filter((term) => !term.isNegated && SOURCE[term.fieldKey!]).flatMap((term) => SOURCE[term.fieldKey!]),
        ),
      ];
  const sources: string[] | null = scoped.length ? scoped : null;
  const capsules = terms.filter((term) => term.capsule).map((term) => term.capsule!);
  const from = [...new Set(terms.filter((term) => term.from).map((term) => term.from!))];
  const isMissing = terms.some((term) => term.isMissing);
  const operators = tokens
    .filter(
      (token) =>
        token.kind !== 'sp' &&
        token.kind !== 'word' &&
        token.kind !== 'cap' &&
        token.kind !== 'from' &&
        token.kind !== 'field',
    )
    .map((token) => token.kind);
  const operator = live.some((term) => term.connector === 'or')
    ? 'OR'
    : live.filter((term) => !term.isNegated).length > 1
      ? 'AND'
      : null;
  return {
    tokens,
    terms,
    groups,
    positive,
    negative: negated,
    capsules,
    from,
    isMissing,
    operator,
    operators,
    fields,
    sources,
    isStructured: operators.length > 0 || capsules.length > 0 || from.length > 0 || fields.length > 0,
  };
}
export function naturalLanguageMatchMessage(message: Message, parsed: NaturalLanguageParse, chat?: Chat): boolean {
  const haystack = fieldHaystack(message, 'core').toLowerCase();
  const hit = (term: NaturalLanguageTerm) => {
    if (term.from) {
      return (message.sender === term.from) !== !!term.isNegated;
    }
    if (term.fieldKey) {
      const isInHaystack = fieldHaystack(message, term.fieldKey, chat).toLowerCase().includes(term.word.toLowerCase());
      return term.isNegated ? !isInHaystack : isInHaystack;
    }
    if (term.capsule) {
      return Capsules.hit(term.capsule, haystack);
    }
    const isMatch = haystack.includes(term.word.toLowerCase());
    return term.isNegated ? !isMatch : isMatch;
  };
  if (!parsed.groups || !parsed.groups.length) {
    return true;
  }
  return parsed.groups.some((terms) => terms.every(hit));
}
export function naturalLanguageMatch(rawHaystack: string, parsed: NaturalLanguageParse): boolean {
  const haystack = (rawHaystack || '').toLowerCase();
  const hit = (term: NaturalLanguageTerm) => {
    if (term.from || term.fieldKey) {
      return true;
    }
    if (term.capsule) {
      return Capsules.hit(term.capsule, haystack);
    }
    const isInHaystack = haystack.includes(term.word.toLowerCase());
    return term.isNegated ? !isInHaystack : isInHaystack;
  };
  if (!parsed.groups || !parsed.groups.length) {
    return true;
  }
  return parsed.groups.some((terms) => terms.every(hit));
}

/* ---------- running a query outside the builder ---------- */
/** a plain text search, expressed as a complex query so results/nav behave the same */
export function textQuery(text: string, appId: string): Query {
  const parsed = parseNaturalLanguage(text);
  const makeNode = (term: NaturalLanguageTerm): QueryNode =>
    term.from
      ? Object.assign(newCondition('sender'), { operator: term.isNegated ? 'isNot' : 'isOneOf', values: [term.from] })
      : Object.assign(newCondition('content'), {
          operator: term.isNegated ? 'none' : 'all',
          words: [term.capsule ? CAPSULE_PREFIX + term.capsule : term.word],
          fieldKey: term.fieldKey || 'core',
        });
  const toGroupNode = (terms: NaturalLanguageTerm[]): QueryNode => {
    if (terms.length === 1) {
      return makeNode(terms[0]);
    }
    const group = newGroup('AND');
    group.children = terms.map(makeNode);
    return group;
  };
  const groups = (parsed.groups || []).filter((group) => group.length);
  const one = groups.length === 1 ? toGroupNode(groups[0]) : null;
  const tree: QueryGroup = !groups.length
    ? Object.assign(newGroup('AND'), {
        children: [Object.assign(newCondition('content'), { operator: 'all', words: [text.trim()], fieldKey: 'core' })],
      })
    : one
      ? one.type === 'group'
        ? one
        : Object.assign(newGroup('AND'), { children: [one] })
      : Object.assign(newGroup('OR'), { children: groups.map(toGroupNode) });
  return { appId: appId || 'all', contacts: [], rooms: [], tree, name: '', plain: text.trim() };
}
export function defaultQuery(appId: string): Query {
  const group = newGroup('AND');
  group.children = [Object.assign(newCondition('content'), { operator: 'all', words: [] })];
  return { appId: appId && appId !== 'none' ? appId : 'all', contacts: [], rooms: [], tree: group, name: '' };
}
export function queryScope(query: Query): Chat[] {
  const appChats = corpus.chats.filter((chat) => appHas(query.appId || 'all', chat.appId));
  return query.rooms && query.rooms.length ? appChats.filter((chat) => query.rooms.includes(chat.id)) : appChats;
}
export function runQuery(query: Query): RanQuery {
  const terms = allTerms(query.tree);
  const results: MatchRecord[] = [];
  queryScope(query).forEach((chat) =>
    chat.days.forEach((chatDay) =>
      chatDay.msgs.forEach((message, index) => {
        if (query.contacts && query.contacts.length && !query.contacts.includes(message.sender)) {
          return;
        }
        const matchRecord: MatchRecord = {
          chat: chat,
          day: chatDay,
          message: message,
          before: chatDay.msgs[index - 1] || null,
          after: chatDay.msgs[index + 1] || null,
        };
        if (evaluateNode(query.tree, matchRecord)) {
          results.push(matchRecord);
        }
      }),
    ),
  );
  return { results, terms, capsules: treeCapsules(query.tree), at: Date.now() };
}
/** which of the query terms actually appear in this message */
export function hitTerms(matchRecord: MatchRecord, terms: string[]): string[] {
  const haystack = [
    matchRecord.message.text,
    matchRecord.message.voiceTranscriptText,
    matchRecord.message.fileContent && matchRecord.message.fileContent.text,
    matchRecord.message.stickerText,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return (terms || []).filter((term) => term && haystack.includes(term.toLowerCase()));
}
/** one entry per chat: count, first match, latest match */
export function groupByChat(results: MatchRecord[]): ChatGroup[] {
  const byChat = new Map<string, { chat: ChatSummary; rows: MatchRecord[] }>();
  results.forEach((matchRecord) => {
    if (!byChat.has(matchRecord.chat.id)) {
      byChat.set(matchRecord.chat.id, { chat: matchRecord.chat, rows: [] });
    }
    byChat.get(matchRecord.chat.id)!.rows.push(matchRecord);
  });
  return [...byChat.values()]
    .map((group) => ({
      ...group,
      count: group.rows.length,
      first: group.rows[0],
      last: group.rows[group.rows.length - 1],
    }))
    .sort((first, second) => second.count - first.count);
}
/** short snippet centred on the first matching term */
export function snipAround(text: string, terms: string[], length = 96): string {
  const source = text || '';
  if (!terms || !terms.length) {
    return source.slice(0, length);
  }
  const lower = source.toLowerCase();
  const at = terms.reduce((best, term) => {
    const found = lower.indexOf((term || '').toLowerCase());
    return found !== -1 && (best === -1 || found < best) ? found : best;
  }, -1);
  if (at <= 30) {
    return source.slice(0, length);
  }
  return '…' + source.slice(at - 24, at - 24 + length);
}

/* ---------- shareable query link ---------- */
export function copyText(text: string): void {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
  } catch {
    /* ignore */
  }
  try {
    navigator.clipboard && navigator.clipboard.writeText(text).catch(() => {});
  } catch {
    /* ignore */
  }
}
export const shareUrl = () => location.href;
export function encodeQuery(query: Query, ui?: any): string {
  try {
    const json = JSON.stringify({
      appId: query.appId,
      contacts: query.contacts,
      rooms: query.rooms,
      tree: query.tree,
      name: query.name || '',
      filters: (ui && ui.filters) || null,
      modes: (ui && ui.modes) || null,
      sort: (ui && ui.sort) || null,
    });
    return btoa(unescape(encodeURIComponent(json))).replace(/=+$/, '');
  } catch {
    return '';
  }
}
export function decodeQuery(encoded: string): Query | null {
  try {
    const parsed = JSON.parse(decodeURIComponent(escape(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')))));
    if (!parsed || !parsed.tree) {
      return null;
    }
    return {
      appId: parsed.appId,
      contacts: parsed.contacts || [],
      rooms: parsed.rooms || [],
      tree: parsed.tree,
      name: parsed.name || '',
      viewState: { filters: parsed.filters || null, modes: parsed.modes || null, sort: parsed.sort || null },
    };
  } catch {
    return null;
  }
}
export function readQueryHash(): Query | null {
  const match = /[#&]q=([^&]+)/.exec(location.hash || '');
  return match ? decodeQuery(match[1]) : null;
}
export function writeQueryHash(query: Query | null, ui?: any): void {
  try {
    const rest = (location.hash || '')
      .replace(/^#/, '')
      .split('&')
      .filter((part) => part && !/^q=/.test(part));
    const parts = (query ? ['q=' + encodeQuery(query, ui)] : []).concat(rest);
    history.replaceState(null, '', location.pathname + location.search + (parts.length ? '#' + parts.join('&') : ''));
  } catch {
    /* ignore */
  }
}
