import { DateRange, TimeZoneSetting } from './corpus.types';
import { Alert, SavedSearch, Queue, SeenRecord } from './saved-searches.types';
import { Query, RanQuery } from './query.types';
import { ComplexSearchFilters, ComplexSearchModes } from './facets.types';

export type Page = 'chats' | 'profile' | 'alerts' | 'queues';

/** Smart-summary navigator over the source messages of one summary sentence. */
export type SmartSummaryNavigation = {
  chatId: string;
  items: { id: string }[];
  i: number;
  tick: number;
  [key: string]: any;
};

export type AppState = {
  page: Page;
  appId: string;
  defaultApp: string;
  cxAutoOpen: boolean;
  usrAutoCollapse: boolean;
  smartSum: number;
  ssNav: SmartSummaryNavigation | null;
  tz: TimeZoneSetting;
  savedSearches: SavedSearch[];
  alerts: Alert[];
  queues: Queue[];
  qSeen: Record<string, SeenRecord>;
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
  cxFilters: ComplexSearchFilters;
  cxModes: ComplexSearchModes;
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

export type Action = { type: string; [key: string]: any };

export type PaneWidths = { usr: number; chat: number; res: number; fil: number; nav: number };
