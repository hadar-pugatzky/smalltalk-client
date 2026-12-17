import { Chat, ChatDay, ChatSummary, Message } from './chat.types';

export type QueryCondition = {
  id: string;
  type: 'cond';
  field: string;
  operator: string;
  words: string[];
  values: string[];
  from: string;
  to: string;
  kind: string;
  fieldKey?: string;
};

export type QueryGroup = { id: string; type: 'group'; operator: 'AND' | 'OR'; children: QueryNode[] };

export type QueryNode = QueryCondition | QueryGroup;

export type Query = {
  appId: string;
  contacts: string[];
  rooms: string[];
  tree: QueryGroup;
  name: string;
  plain?: string;
  viewState?: any;
};

/** A matching message in its chat and local day; `before` / `after` are only known for loaded chats. */
export type MatchRecord = {
  chat: ChatSummary;
  day: Pick<ChatDay, 'date' | 'iso'>;
  message: Message;
  before: Message | null;
  after: Message | null;
};

export type RanQuery = { results: MatchRecord[]; terms: string[]; capsules: string[]; at: number };

/* ---------- expression string ---------- */
export type ExpressionToken = { text: string; className: string };

/* ---------- multi-term highlight segments (one color per term) ---------- */
export type HighlightSegment = { text: string; term?: number };

export type NaturalLanguageTerm = {
  word: string;
  fieldKey?: string;
  from?: string;
  capsule?: string;
  connector: string | null;
  isNegated: boolean;
  isMissing: boolean;
};

export type NaturalLanguageParse = {
  tokens: { text: string; kind: string }[];
  terms: NaturalLanguageTerm[];
  groups: NaturalLanguageTerm[][];
  positive: string[];
  negative: string[];
  capsules: string[];
  from: string[];
  isMissing: boolean;
  operator: 'AND' | 'OR' | null;
  operators: string[];
  fields: NaturalLanguageTerm[];
  sources: string[] | null;
  isStructured: boolean;
};

export type ChatGroup = {
  chat: ChatSummary;
  rows: MatchRecord[];
  count: number;
  first: MatchRecord;
  last: MatchRecord;
};

export type MessageMatchSource = { text: string; icon?: string; label?: string; kind?: boolean };
