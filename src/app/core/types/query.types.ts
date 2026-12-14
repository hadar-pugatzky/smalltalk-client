import { Chat, ChatDay, Message } from './corpus.types';

export type QCond = {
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

export type QGroup = { id: string; type: 'group'; op: 'AND' | 'OR'; children: QNode[] };

export type QNode = QCond | QGroup;

export type Query = {
  appId: string;
  contacts: string[];
  rooms: string[];
  tree: QGroup;
  name: string;
  plain?: string;
  _ui?: any;
};

export type MatchRec = { chat: Chat; day: ChatDay; msg: Message; before: Message | null; after: Message | null };

export type RanQuery = { results: MatchRec[]; terms: string[]; caps: string[]; at: number };

/* ---------- expression string ---------- */
export type ExprTok = { t: string; cls: string };

/* ---------- multi-term highlight segments (one color per term) ---------- */
export type HlSeg = { t: string; term?: number };

export type NlTerm = {
  w: string;
  fk?: string;
  from?: string;
  cap?: string;
  conn: string | null;
  neg: boolean;
  miss: boolean;
};

export type NlParse = {
  tokens: { t: string; kind: string }[];
  terms: NlTerm[];
  groups: NlTerm[][];
  pos: string[];
  neg: string[];
  caps: string[];
  from: string[];
  miss: boolean;
  op: 'AND' | 'OR' | null;
  ops: string[];
  fields: NlTerm[];
  srcs: string[] | null;
  has: boolean;
};

export type ChatGroup = { chat: Chat; rows: MatchRec[]; n: number; first: MatchRec; last: MatchRec };

export type MmSource = { text: string; icon?: string; label?: string; kind?: boolean };
