import { AlertSort, AlertSortKey } from '../types/alerts.types';

/** The newest alerts, read with every poll. */
export const ALERTS_PAGE_SIZE = 30;

/** The older ones, read at a time until all are loaded: the API cannot count or search the alerts by name. */
export const OLDER_ALERTS_PAGE_SIZE = 500;

/** How often the unseen count, and the newest alerts while their page is open, are read again. */
export const ALERTS_POLL_MILLISECONDS = 5_000;

export const ALERT_SORT_KEYS: AlertSortKey[] = ['alert', 'user', 'app', 'chat', 'time'];

/** Newest first. */
export const DEFAULT_ALERT_SORT: AlertSort = { key: 'time', isDescending: true };

/** Requests sent at the same time when each of many alerts needs one of its own. */
export const ALERT_REQUESTS_AT_ONCE = 6;
