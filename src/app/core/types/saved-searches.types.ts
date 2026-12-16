import { QueryGroup } from './query.types';

export type SearchQueueMeta = {
  state: 'running' | 'queued' | 'pending' | 'idle';
  pending: number;
  next: string;
  progress?: number;
};

export type SavedSearch = {
  id: string;
  name: string;
  appId: string;
  contacts: string[];
  rooms: string[];
  note?: string;
  created: string;
  lastRun: string;
  hits: number;
  pinned?: boolean;
  queue?: SearchQueueMeta;
  tree: QueryGroup;
  owner?: string;
  shared?: boolean;
  subs?: number;
};

export type Alert = {
  id: string;
  name: string;
  searchId: string;
  channels: string[];
  active: boolean;
  lastTrig: string;
  hits24: number;
};

export type Queue = {
  id: string;
  searchId: string;
  name: string;
  col: string;
  mine?: boolean;
  owner?: string;
  active: boolean;
  words: string[];
  max?: number;
};

export type QueueItem = {
  id: string;
  q: string;
  chatId: string;
  msgId: string;
  sender: string;
  hit: string;
  sent: string;
  qt: string;
  day: string;
  iso: string;
  key: string;
};

export type SeenRecord = { by: string; at: string };

export type QueueStateLike = { queues: Queue[]; qSeen: Record<string, SeenRecord> };
