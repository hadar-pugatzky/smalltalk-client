import { corpus, appHas } from '../data/corpus.db';
import { Capsules, capsuleTokenId, isCapsuleToken } from './capsules.util';
import { Chat, Message } from '../types/corpus.types';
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

const _idCounter = { n: 0 };
export const nextId = (prefix: string) => prefix + ++_idCounter.n;
export const newCondition = (field = 'content'): QueryCondition => ({
  id: nextId('c'),
  type: 'cond',
  field,
  op: FIELDS[field].ops[0],
  words: [],
  values: [],
  from: '',
  to: '',
  kind: 'image',
});
export const newGroup = (operator: 'AND' | 'OR' = 'AND'): QueryGroup => ({
  id: nextId('g'),
  type: 'group',
  op: operator,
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
  if (node.field === 'content' && node.op !== 'none') {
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
  if (node.field === 'content' && node.op !== 'none') {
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
    condition.fk
      ? fieldHaystack(matchRecord.msg, condition.fk, matchRecord.chat)
      : [
          matchRecord.msg.text,
          matchRecord.msg.vtText,
          matchRecord.msg.fc && matchRecord.msg.fc.text,
          matchRecord.msg.stkText,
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
      if (condition.op === 'all' && !words.some(isCapsuleToken)) {
        return words.every(has);
      }
      if (condition.op === 'any' || condition.op === 'all') {
        return words.some(has);
      }
      if (condition.op === 'none') {
        return !words.some(has);
      }
      if (condition.op === 'phrase') {
        return words.some(has);
      }
      return true;
    }
    case 'sender': {
      const isHit = condition.values.includes(matchRecord.msg.sender);
      return condition.op === 'isNot' ? !isHit : isHit;
    }
    case 'chat': {
      const isHit = condition.values.includes(matchRecord.chat.id);
      return condition.op === 'isNot' ? !isHit : isHit;
    }
    case 'attachment': {
      const attachment = matchRecord.msg.attach;
      if (condition.op === 'hasAny') {
        return !!attachment;
      }
      if (condition.op === 'hasNone') {
        return !attachment;
      }
      if (condition.op === 'kindIs') {
        return !!attachment && attachment.kind === condition.kind;
      }
      return true;
    }
    case 'language': {
      const lang = matchRecord.msg.lang || 'he';
      const isHit = condition.values.includes(lang);
      return condition.op === 'isNot' ? !isHit : isHit;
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
  const kids = node.children;
  if (kids.length === 0) {
    return true;
  }
  return node.op === 'AND'
    ? kids.every((queryNode) => evaluateNode(queryNode, matchRecord))
    : kids.some((queryNode) => evaluateNode(queryNode, matchRecord));
}
/* ---------- expression string ---------- */
export function expressionTokens(node: QueryNode, out: ExpressionToken[] = [], depth = 0): ExpressionToken[] {
  if (node.type === 'cond') {
    if (conditionIsEmpty(node)) {
      out.push({ t: '…', cls: 'expression-dim' });
      return out;
    }
    const field = FIELDS[node.field];
    if (node.field === 'content') {
      const join = node.op === 'all' ? ' AND ' : ' OR ';
      if (node.op === 'none') {
        out.push({ t: 'NOT', cls: 'expression-not' });
      }
      out.push({ t: '(', cls: 'expression-parenthesis' });
      node.words.filter(Boolean).forEach((word, index) => {
        if (index) {
          out.push({ t: join.trim(), cls: 'expression-operator' });
        }
        if (isCapsuleToken(word)) {
          const capsule = Capsules.get(capsuleTokenId(word));
          out.push({ t: '#' + (capsule ? capsule.name : '?'), cls: 'expression-term expression-capsule' });
          return;
        }
        out.push({ t: node.op === 'phrase' ? `"${word}"` : word, cls: 'expression-term' });
      });
      out.push({ t: ')', cls: 'expression-parenthesis' });
      return out;
    }
    const values =
      node.field === 'sender'
        ? node.values.map((value) => corpus.P[value]?.name.split(' ')[0]).join('|')
        : node.field === 'chat'
          ? node.values.map((value) => corpus.chatById[value]?.title).join('|')
          : node.field === 'language'
            ? node.values.map((value) => LANGUAGES[value]).join('|')
            : node.field === 'attachment'
              ? node.op === 'kindIs'
                ? KINDS[node.kind]
                : ''
              : '';
    if (node.op === 'isNot' || node.op === 'hasNone') {
      out.push({ t: 'NOT', cls: 'expression-not' });
    }
    out.push({
      t: node.fk && NATURAL_LANGUAGE_FIELDS[node.fk] ? NATURAL_LANGUAGE_FIELDS[node.fk].label : field.label,
      cls: 'expression-field',
    });
    if (values) {
      out.push({ t: ':', cls: 'expression-parenthesis' });
      out.push({ t: values, cls: 'expression-term' });
    }
    return out;
  }
  out.push({ t: '(', cls: 'expression-parenthesis' });
  node.children.forEach((queryNode, index) => {
    if (index) {
      out.push({ t: node.op, cls: 'expression-operator' });
    }
    expressionTokens(queryNode, out, depth + 1);
  });
  out.push({ t: ')', cls: 'expression-parenthesis' });
  return out;
}
/* ---------- multi-term highlight segments (one color per term) ---------- */
export function multiHighlight(text: string, terms: string[]): HighlightSegment[] {
  if (!text) {
    return [];
  }
  if (!terms || !terms.length) {
    return [{ t: text }];
  }
  const hits: { s: number; e: number; ti: number }[] = [];
  const lower = text.toLowerCase();
  terms.forEach((term, termIndex) => {
    const lowerTerm = (term || '').toLowerCase();
    if (!lowerTerm) {
      return;
    }
    indexesOf(lower, lowerTerm).forEach((offset) =>
      hits.push({ s: offset, e: offset + lowerTerm.length, ti: termIndex }),
    );
  });
  if (!hits.length) {
    return [{ t: text }];
  }
  hits.sort((first, second) => first.s - second.s || second.e - first.e);
  const merged = hits.reduce<typeof hits>((result, hit) => {
    if (hit.s >= (result.length ? result[result.length - 1].e : -1)) {
      result.push(hit);
    }
    return result;
  }, []);
  const out: HighlightSegment[] = [];
  const position = merged.reduce((at, hit) => {
    if (hit.s > at) {
      out.push({ t: text.slice(at, hit.s) });
    }
    out.push({ t: text.slice(hit.s, hit.e), term: hit.ti % 6 });
    return hit.e;
  }, 0);
  if (position < text.length) {
    out.push({ t: text.slice(position) });
  }
  return out;
}
/* @שם_משתמש → messages from that person (spaces in the name become _) */
export const personToken = (person: any): string => (person.baseName || person.name).trim().replace(/\s+/g, '_');
export function personByToken(token: string): any {
  const lowered = String(token || '').toLowerCase();
  return (
    Object.values(corpus.P).find(
      (person: any) =>
        personToken(person).toLowerCase() === lowered ||
        person.id === lowered ||
        (person.origBase && person.origBase.trim().replace(/\s+/g, '_').toLowerCase() === lowered),
    ) || null
  );
}
export const naturalLanguageFieldOf = (key: string): string | null => {
  const lowered = String(key || '').toLowerCase();
  return (
    Object.keys(NATURAL_LANGUAGE_FIELDS).find((field) => NATURAL_LANGUAGE_FIELDS[field].a.includes(lowered)) || null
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
  return { q: match[2], start, end };
}
/* caret inside the value of a :field: token → { fk, q, start, end } (start = value start) */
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
  return { fk: fieldKey, q: match[3], start, end };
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
        .filter((option) => option.v.toLowerCase().includes(needle) || (option.tokV || '').includes(needle))
        .sort((first, second) => first.v.toLowerCase().indexOf(needle) - second.v.toLowerCase().indexOf(needle))
    : all.sort((first, second) => first.v.localeCompare(second.v, 'he'));
  return out.slice(0, 60);
}
function fieldValueOptions(fieldKey: string, chats: Chat[]): any[] | null {
  if (fieldKey === 'sender') {
    const seen = new Set<string>();
    chats.forEach((chat) =>
      chat.days.forEach((chatDay) => chatDay.msgs.forEach((message) => seen.add(message.sender))),
    );
    return [...seen]
      .map((id) => corpus.P[id])
      .filter(Boolean)
      .map((person) => ({ v: person.name, sub: person.phone || '', person: person, tokV: personToken(person) }));
  } else if (fieldKey === 'chat') {
    return chats.map((chat) => ({ v: chat.title, sub: chat.app ? chat.app.name : '', chat: chat }));
  } else if (fieldKey === 'kind') {
    const has = new Set<string>();
    chats.forEach((chat) =>
      chat.days.forEach((chatDay) => chatDay.msgs.forEach((message) => message.attach && has.add(message.attach.kind))),
    );
    return Object.keys(KINDS)
      .filter((kind) => has.has(kind))
      .map((kind) => ({ v: KINDS[kind], sub: kind, tokV: kind }));
  } else if (fieldKey === 'fname') {
    const out: any[] = [];
    const seen = new Set<string>();
    chats.forEach((chat) =>
      chat.days.forEach((chatDay) =>
        chatDay.msgs.forEach((message) => {
          if (message.attach && message.attach.name && !seen.has(message.attach.name)) {
            seen.add(message.attach.name);
            out.push({ v: message.attach.name, sub: chat.title });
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
      NATURAL_LANGUAGE_FIELDS[field].a.some((alias) => alias.toLowerCase().startsWith(needle)),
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
  return value ? { fk: fieldKey, v: value } : null;
}
/* the text a field term is matched against; no field ("core") = message body + file content + transcript only */
export function fieldHaystack(message: Message, fieldKey: string, chat?: Chat): string {
  switch (fieldKey) {
    case 'text':
      return message.text || '';
    case 'fc':
      return [message.fc && message.fc.text, message.vtText].filter(Boolean).join(' ');
    case 'sender': {
      const person: any = corpus.P[message.sender];
      return person ? [person.name, person.baseName, person.origBase].filter(Boolean).join(' ') : '';
    }
    case 'chat':
      return (chat && chat.title) || '';
    case 'fname':
      return (message.attach && message.attach.name) || '';
    case 'kind':
      return message.attach
        ? message.attach.kind + ' ' + (KINDS[message.attach.kind] || '') + (message.attach.voice ? ' קולית voice' : '')
        : '';
    default:
      return [message.text, message.vtText, message.fc && message.fc.text].filter(Boolean).join(' ');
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
    .map((part) => (/^\s+$/.test(part) ? { t: part, kind: 'sp' } : { t: part, kind: naturalLanguageKind(part) }));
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
  const state: { conn: string | null; isNeg: boolean; cur: string[] } = { conn: null, isNeg: false, cur: [] };
  const push = (term: any) => {
    terms.push({ ...term, conn: terms.length ? state.conn || 'and' : null, neg: state.isNeg, miss: false });
    state.conn = null;
    state.isNeg = false;
  };
  const flush = () => {
    const phrase = state.cur.join(' ').trim();
    state.cur = [];
    if (phrase) {
      push({ w: phrase });
    }
  };
  tokens.forEach((token) => {
    if (token.kind === 'sp') {
      return;
    }
    if (token.kind === 'word') {
      state.cur.push(token.t);
      return;
    }
    if (token.kind === 'field') {
      flush();
      const fieldToken = naturalLanguageFieldToken(token.t)!;
      push({ w: fieldToken.v, fk: fieldToken.fk });
      return;
    }
    if (token.kind === 'from') {
      flush();
      const person = personByToken(token.t.slice(1));
      push({ w: person.name, from: person.id });
      return;
    }
    if (token.kind === 'cap') {
      flush();
      const capsule = Capsules.byName(token.t.slice(1))!;
      const isNegated = state.isNeg;
      state.isNeg = false;
      push({ w: capsule.name, cap: capsule.id });
      if (isNegated) {
        terms[terms.length - 1].neg = false;
      }
      return;
    }
    flush();
    if (token.kind === 'not') {
      state.isNeg = true;
    } else {
      state.conn = token.kind;
    }
  });
  flush();
  const live = terms.filter((term) => !term.miss);
  const groups: NaturalLanguageTerm[][] = [];
  live.forEach((term) => {
    if (!groups.length || term.conn === 'or') {
      groups.push([term]);
    } else {
      groups[groups.length - 1].push(term);
    }
  });
  const position: string[] = [];
  live
    .filter((term) => !term.neg && !term.from && (!term.fk || ['text', 'fc', 'fname'].includes(term.fk)))
    .forEach((term) => {
      if (term.cap) {
        Capsules.get(term.cap)!.words.forEach((word) => position.push(word));
      } else {
        position.push(term.w);
      }
    });
  const negated = live.filter((term) => term.neg && !term.from && !term.fk).map((term) => term.w);
  const fields = terms.filter((term) => term.fk);
  /* snippet source: only the fields the user scoped to (null = anywhere) */
  const SOURCE: Record<string, string[]> = { text: ['text'], fc: ['vt', 'fc'] };
  const scoped = live.some((term) => !term.neg && !term.fk && !term.from)
    ? []
    : [...new Set(fields.filter((term) => !term.neg && SOURCE[term.fk!]).flatMap((term) => SOURCE[term.fk!]))];
  const sources: string[] | null = scoped.length ? scoped : null;
  const capsules = terms.filter((term) => term.cap).map((term) => term.cap!);
  const from = [...new Set(terms.filter((term) => term.from).map((term) => term.from!))];
  const isMiss = terms.some((term) => term.miss);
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
  const operator = live.some((term) => term.conn === 'or')
    ? 'OR'
    : live.filter((term) => !term.neg).length > 1
      ? 'AND'
      : null;
  return {
    tokens,
    terms,
    groups,
    pos: position,
    neg: negated,
    caps: capsules,
    from,
    miss: isMiss,
    op: operator,
    ops: operators,
    fields,
    srcs: sources,
    has: operators.length > 0 || capsules.length > 0 || from.length > 0 || fields.length > 0,
  };
}
export function naturalLanguageMatchMessage(message: Message, parsed: NaturalLanguageParse, chat?: Chat): boolean {
  const haystack = fieldHaystack(message, 'core').toLowerCase();
  const hit = (term: NaturalLanguageTerm) => {
    if (term.from) {
      return (message.sender === term.from) !== !!term.neg;
    }
    if (term.fk) {
      const isInHaystack = fieldHaystack(message, term.fk, chat).toLowerCase().includes(term.w.toLowerCase());
      return term.neg ? !isInHaystack : isInHaystack;
    }
    if (term.cap) {
      return Capsules.hit(term.cap, haystack);
    }
    const isMatch = haystack.includes(term.w.toLowerCase());
    return term.neg ? !isMatch : isMatch;
  };
  if (!parsed.groups || !parsed.groups.length) {
    return true;
  }
  return parsed.groups.some((terms) => terms.every(hit));
}
export function naturalLanguageMatch(rawHaystack: string, parsed: NaturalLanguageParse): boolean {
  const haystack = (rawHaystack || '').toLowerCase();
  const hit = (term: NaturalLanguageTerm) => {
    if (term.from || term.fk) {
      return true;
    }
    if (term.cap) {
      return Capsules.hit(term.cap, haystack);
    }
    const isInHaystack = haystack.includes(term.w.toLowerCase());
    return term.neg ? !isInHaystack : isInHaystack;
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
      ? Object.assign(newCondition('sender'), { op: term.neg ? 'isNot' : 'isOneOf', values: [term.from] })
      : Object.assign(newCondition('content'), {
          op: term.neg ? 'none' : 'all',
          words: [term.cap ? CAPSULE_PREFIX + term.cap : term.w],
          fk: term.fk || 'core',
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
        children: [Object.assign(newCondition('content'), { op: 'all', words: [text.trim()], fk: 'core' })],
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
  group.children = [Object.assign(newCondition('content'), { op: 'all', words: [] })];
  return { appId: appId && appId !== 'all' ? appId : 'wm', contacts: [], rooms: [], tree: group, name: '' };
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
          msg: message,
          before: chatDay.msgs[index - 1] || null,
          after: chatDay.msgs[index + 1] || null,
        };
        if (evaluateNode(query.tree, matchRecord)) {
          results.push(matchRecord);
        }
      }),
    ),
  );
  return { results, terms, caps: treeCapsules(query.tree), at: Date.now() };
}
/** which of the query terms actually appear in this message */
export function hitTerms(matchRecord: MatchRecord, terms: string[]): string[] {
  const haystack = [
    matchRecord.msg.text,
    matchRecord.msg.vtText,
    matchRecord.msg.fc && matchRecord.msg.fc.text,
    matchRecord.msg.stkText,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return (terms || []).filter((term) => term && haystack.includes(term.toLowerCase()));
}
/** one entry per chat: count, first match, latest match */
export function groupByChat(results: MatchRecord[]): ChatGroup[] {
  const byChat = new Map<string, { chat: Chat; rows: MatchRecord[] }>();
  results.forEach((matchRecord) => {
    if (!byChat.has(matchRecord.chat.id)) {
      byChat.set(matchRecord.chat.id, { chat: matchRecord.chat, rows: [] });
    }
    byChat.get(matchRecord.chat.id)!.rows.push(matchRecord);
  });
  return [...byChat.values()]
    .map((group) => ({ ...group, n: group.rows.length, first: group.rows[0], last: group.rows[group.rows.length - 1] }))
    .sort((first, second) => second.n - first.n);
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
      a: query.appId,
      c: query.contacts,
      r: query.rooms,
      t: query.tree,
      n: query.name || '',
      f: (ui && ui.filters) || null,
      m: (ui && ui.modes) || null,
      s: (ui && ui.sort) || null,
    });
    return btoa(unescape(encodeURIComponent(json))).replace(/=+$/, '');
  } catch {
    return '';
  }
}
export function decodeQuery(encoded: string): Query | null {
  try {
    const parsed = JSON.parse(decodeURIComponent(escape(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')))));
    if (!parsed || !parsed.t) {
      return null;
    }
    return {
      appId: parsed.a,
      contacts: parsed.c || [],
      rooms: parsed.r || [],
      tree: parsed.t,
      name: parsed.n || '',
      _ui: { filters: parsed.f || null, modes: parsed.m || null, sort: parsed.s || null },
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
