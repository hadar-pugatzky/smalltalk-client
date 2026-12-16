import { DateRange, TimeZoneSetting } from './corpus.types';
import { Alert, SavedSearch, Queue, SeenRecord } from './saved-searches.types';
import { Query, RanQuery } from './query.types';
import { ComplexSearchFilters, ComplexSearchModes } from './facets.types';

export type Page = 'chats' | 'profile' | 'alerts' | 'queues';

/** Smart-summary navigator over the source messages of one summary sentence. */
export type SmartSummaryNavigation = {
  chatId: string;
  items: { id: string }[];
  index: number;
  tick: number;
  [key: string]: any;
};

export type AppState = {
  page: Page;
  appId: string;
  defaultApp: string;
  complexSearchAutoOpen: boolean;
  usersAutoCollapse: boolean;
  smartSummaryDays: number;
  smartSummaryNavigation: SmartSummaryNavigation | null;
  timeZone: TimeZoneSetting;
  savedSearches: SavedSearch[];
  alerts: Alert[];
  queues: Queue[];
  queueSeen: Record<string, SeenRecord>;
  /** queue board: open context panel (queue id + chat id) */
  queuePanel: { queueId: string; chatId: string } | null;
  queueFocus: { queueId: string; time: number } | null;
  newAlertFor: string | null;
  loadSearch: any;
  complexQuery: Query | null;
  complexSearchOpen: boolean;
  complexSearchRun: RanQuery | null;
  complexSearchKey: number;
  complexSearchEditId: string | null;
  complexSearchFilters: ComplexSearchFilters;
  complexSearchModes: ComplexSearchModes;
  complexSearchSort: string;
  range: DateRange;
  globalSearch: string;
  listSearch: string;
  usersSearch: string;
  activeChat: string | null;
  subjectId: string | null;
  detailsOpen: boolean;
  detailsWide: boolean;
  chatSearchOpen: boolean;
  chatSearch: string;
  translationOn: boolean;
  translationTimerId: string | null;
  markedMessageId: string | null;
  viewer: { chatId: string; fileId: string; attachment: any } | null;
  pendingScroll: string | null;
  deepLinkMessageId: string | null;
  wallpaper: boolean;
  pinnedChatIds: string[];
  pinnedUserIds: string[];
};

export type Action = { type: string; [key: string]: any };

export type PaneWidths = { users: number; chat: number; results: number; filters: number; navigation: number };
