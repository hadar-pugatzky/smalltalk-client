import { AppSource, Chat, DateRange, Notification, Person, Subject, Zone } from '../models/corpus.types';

/**
 * In-memory corpus shared by the whole client (the prototype's `window.STData`).
 * Filled once at startup from `/api/bootstrap` (see CorpusService) and then read
 * synchronously everywhere — the corpus is read-only investigative data.
 */
export type Db = {
  apps: AppSource[];
  /** lookup by id; also resolves multi-app scopes such as "wm,tg" */
  appById: Record<string, AppSource>;
  P: Record<string, Person>;
  chats: Chat[];
  chatById: Record<string, Chat>;
  subjects: Subject[];
  subjectById: Record<string, Subject>;
  notifications: Notification[];
  translators: { id: string; name: string }[];
  zones: Zone[];
  dateRange: DateRange;
  today: string;
};
