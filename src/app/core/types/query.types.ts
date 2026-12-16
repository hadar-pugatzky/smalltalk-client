import { Chat, ChatDay, Message } from './corpus.types';

export type QueryCondition = {
  id: string;
  type: 'cond';
  field: string;
  op: string;
  words: string[];
  values: string[];
  from: string;
  to: string;
  kind: string;
  fk?: string;
};

export type QueryGroup = { id: string; type: 'group'; op: 'AND' | 'OR'; children: QueryNode[] };

export type QueryNode = QueryCondition | QueryGroup;

export type Query = {
  appId: string;
  contacts: string[];
  rooms: string[];
  tree: QueryGroup;
  name: string;
  plain?: string;
  _ui?: any;
};

export type MatchRecord = { chat: Chat; day: ChatDay; msg: Message; before: Message | null; after: Message | null };

export type RanQuery = { results: MatchRecord[]; terms: string[]; caps: string[]; at: number };

/* ---------- expression string ---------- */
export type ExpressionToken = { t: string; cls: string };

/* ---------- multi-term highlight segments (one color per term) ---------- */
export type HighlightSegment = { t: string; term?: number };

export type NaturalLanguageTerm = {
  w: string;
  fk?: string;
  from?: string;
  cap?: string;
  conn: string | null;
  neg: boolean;
  miss: boolean;
};

export type NaturalLanguageParse = {
  tokens: { t: string; kind: string }[];
  terms: NaturalLanguageTerm[];
  groups: NaturalLanguageTerm[][];
  pos: string[];
  neg: string[];
  caps: string[];
  from: string[];
  miss: boolean;
  op: 'AND' | 'OR' | null;
  ops: string[];
  fields: NaturalLanguageTerm[];
  srcs: string[] | null;
  has: boolean;
};

export type ChatGroup = { chat: Chat; rows: MatchRecord[]; n: number; first: MatchRecord; last: MatchRecord };

export type MessageMatchSource = { text: string; icon?: string; label?: string; kind?: boolean };
