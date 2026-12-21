import { AlertSort } from './alerts.types';
import { DateRange, GalleryItem, TimeZoneSetting } from './chat.types';
import { Query } from './query.types';
import { ComplexSearchFilters, ComplexSearchModes } from './facets.types';

export type Page = 'chats' | 'profile' | 'alerts' | 'queues';

/** The alerts page: the alerts that came in, the rules behind them, or the form of one rule. */
export type AlertsView = 'inbox' | 'rules' | 'form';

/** Smart-summary navigator over the source messages of one summary sentence. */
export type SmartSummaryNavigationItem = { id: string; sentenceIndex: number };

/** One summary's sentences and their source messages, as `smartSummaryNavigationOf` builds it. */
export type SmartSummaryNavigationSource = {
  chatId: string;
  title: string;
  days: number;
  sentences: string[];
  items: SmartSummaryNavigationItem[];
};

export type SmartSummaryNavigation = SmartSummaryNavigationSource & {
  index: number;
  tick: number;
};

export type AppState = {
  page: Page;
  alertsView: AlertsView;
  /** the rule in the alerts form; `null` for a new one */
  alertRuleId: string | null;
  /** the folder open in the received alerts: an alert's name; `null` for all of them */
  alertFolder: string | null;
  alertSort: AlertSort;
  appId: string;
  defaultApp: string;
  complexSearchAutoOpen: boolean;
  usersAutoCollapse: boolean;
  smartSummaryDays: number;
  smartSummaryNavigation: SmartSummaryNavigation | null;
  timeZone: TimeZoneSetting;
  /** queue board: open context panel (queue id + chat id) */
  queuePanel: { queueId: string; chatId: string } | null;
  queueFocus: { queueId: string; time: number } | null;
  complexQuery: Query | null;
  complexSearchOpen: boolean;
  complexSearchKey: number;
  complexSearchEditId: string | null;
  complexSearchFilters: ComplexSearchFilters;
  complexSearchModes: ComplexSearchModes;
  complexSearchSort: string;
  range: DateRange;
  globalSearch: string;
  usersSearch: string;
  activeChat: string | null;
  subjectId: string | null;
  detailsOpen: boolean;
  detailsWide: boolean;
  chatSearchOpen: boolean;
  translationOn: boolean;
  translationTimerId: string | null;
  markedMessageId: string | null;
  viewer: { chatId: string; fileId: string; attachment: GalleryItem | null } | null;
  pendingScroll: string | null;
  deepLinkMessageId: string | null;
  pinnedChatIds: string[];
  pinnedUserIds: string[];
};

export type Action = { type: string; [key: string]: any };

export type PaneWidths = { users: number; chat: number; results: number; filters: number };
