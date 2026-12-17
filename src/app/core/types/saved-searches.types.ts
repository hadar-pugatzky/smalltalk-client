import { Observable } from 'rxjs';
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
  subscriberCount?: number;
  /** the signed-in user's own search (the server sets it) */
  mine?: boolean;
};

export type Alert = {
  id: string;
  name: string;
  searchId: string;
  channels: string[];
  active: boolean;
  lastTriggered: string;
  hitsLast24Hours: number;
  mine?: boolean;
};

export type Queue = {
  id: string;
  searchId: string;
  name: string;
  color: string;
  mine?: boolean;
  owner?: string;
  active: boolean;
  words: string[];
  max?: number;
  /** a team queue every user sees */
  shared?: boolean;
};

export type QueueItem = {
  id: string;
  queueId: string;
  chatId: string;
  messageId: string;
  sender: string;
  hit: string;
  sent: string;
  queuedTime: string;
  day: string;
  queuedIsoDate: string;
  key: string;
};

export type SeenRecord = { by: string; at: string };

export type QueueStateLike = { queues: Queue[]; queueSeen: Record<string, SeenRecord> };

/** The REST calls behind a server-backed list (saved searches, alerts, queues). */
export type RemoteCollectionApi<Entity> = {
  list(): Observable<Entity[]>;
  create(fields: Partial<Entity>): Observable<Entity>;
  update(id: string, patch: Partial<Entity>): Observable<Entity>;
  remove(id: string): Observable<void>;
};
