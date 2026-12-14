import { DateRange, TzSetting } from '../models/corpus.types';
import { Alert, SavedSearch } from '../domain/saved-searches.types';
import { Queue, SeenRec } from '../domain/queues.types';
import { Query, RanQuery } from '../domain/query.types';
import { CxFilters, CxModes } from '../domain/facets.types';

export type Page = 'chats' | 'profile' | 'alerts' | 'queues';

/** Smart-summary navigator over the source messages of one summary sentence. */
export type SsNav = { chatId: string; items: { id: string }[]; i: number; tick: number; [k: string]: any; };

export type AppState = {
  page: Page;
  appId: string;
  defaultApp: string;
  cxAutoOpen: boolean;
  usrAutoCollapse: boolean;
  smartSum: number;
  ssNav: SsNav | null;
  tz: TzSetting;
  savedSearches: SavedSearch[];
  alerts: Alert[];
  queues: Queue[];
  qSeen: Record<string, SeenRec>;
  /** queue board: open context panel (queue id + chat id) */
  qPanel: { q: string; c: string } | null;
  qFocus: { q: string; t: number } | null;
  newAlertFor: string | null;
  loadSearch: any;
  cx: Query | null;
  cxOpen: boolean;
  cxRan: RanQuery | null;
  cxKey: number;
  cxEditId: string | null;
  cxFilters: CxFilters;
  cxModes: CxModes;
  cxSort: string;
  range: DateRange;
  gsearch: string;
  listSearch: string;
  usrSearch: string;
  activeChat: string | null;
  subjectId: string | null;
  detailsOpen: boolean;
  detailsWide: boolean;
  chatSearchOpen: boolean;
  chatSearch: string;
  transOn: boolean;
  transId: string | null;
  markedMsg: string | null;
  viewer: { chatId: string; fileId: string; att: any } | null;
  pendingScroll: string | null;
  deepLinkMsg: string | null;
  wallpaper: boolean;
  pinChats: string[];
  pinUsers: string[];
};

export type Action = { type: string; [k: string]: any };

export type PaneWidths = { usr: number; chat: number; res: number; fil: number; nav: number; };
