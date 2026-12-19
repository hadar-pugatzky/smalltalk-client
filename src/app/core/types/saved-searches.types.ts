import { Observable } from 'rxjs';
import { ApplicationDto, Message } from './chat.types';
import { ComplexCondition } from './complex-search-api.types';
import { QueryGroup } from './query.types';
import { QueueLoad } from './queue-items.types';

/** A saved search as `/queues` returns it; `GET /queues` expands `application`, the others return its id. */
export type QueueDto = {
  id: string;
  name: string;
  query: ComplexCondition;
  application: string | ApplicationDto | null;
  admins: string[];
  createdAt: string;
};

/** What `POST /queues/save` takes; `PATCH /queues/:id` takes any part of it. */
export type QueueFieldsDto = { name: string; query: ComplexCondition; application: string; admins: string[] };

/** A saved search, on one application. The API calls it a queue; here a queue is one shown on the queue board. */
export type SavedSearch = {
  id: string;
  name: string;
  appId: string;
  tree: QueryGroup;
  /** emails of the users who may change it; one the signed-in user administers is "mine" */
  admins: string[];
  createdAt: string;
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

export type QueueItem = {
  id: string;
  queueId: string;
  chatId: string;
  messageId: string;
  message: Message;
  sender: string;
  hit: string;
  /** the message's local time, day label and date */
  sent: string;
  day: string;
  isoDate: string;
  key: string;
};

export type QueueStateLike = {
  queues: SavedSearch[];
  queueLoads: Record<string, QueueLoad>;
};

/** The REST calls behind a server-backed list (saved searches, alerts). */
export type RemoteCollectionApi<Entity> = {
  list(): Observable<Entity[]>;
  create(fields: Partial<Entity>): Observable<Entity>;
  update(id: string, patch: Partial<Entity>): Observable<Entity>;
  remove(id: string): Observable<void>;
};
