import { ALERT_SORT_KEYS, DEFAULT_ALERT_SORT } from '../consts/alerts.consts';
import { Alert, AlertDto, AlertSort } from '../types/alerts.types';

export const toAlert = (alert: AlertDto, email: string): Alert => ({
  id: alert._id,
  ruleName: alert.alertRuleName,
  chatId: alert.url.split('/').at(-1) ?? '',
  createdAt: alert.createdAt,
  isSeen: alert.readBy.includes(email),
});

/** The newest page on top of the loaded alerts; only the page when they do not meet, so that no alert is skipped. */
export function withNewestPage(loaded: Alert[], newest: Alert[]): Alert[] {
  const newestIds = new Set(newest.map((alert) => alert.id));
  const isMeeting = loaded.some((alert) => newestIds.has(alert.id));
  return isMeeting ? [...newest, ...loaded.filter((alert) => !newestIds.has(alert.id))] : newest;
}

/** One of the texts contains the search term, whatever the case. An empty term is in everything. */
export const isTextMatch = (searchTerm: string, texts: (string | null | undefined)[]): boolean => {
  const term = searchTerm.trim().toLowerCase();
  return !term || texts.some((text) => text?.toLowerCase().includes(term));
};

/** The sort as the URL has it, `user` or `user-desc`; empty for the default one. */
export const alertSortParam = ({ key, isDescending }: AlertSort): string =>
  key === DEFAULT_ALERT_SORT.key && isDescending === DEFAULT_ALERT_SORT.isDescending
    ? ''
    : key + (isDescending ? '-desc' : '');

export function parseAlertSort(param: string | undefined): AlertSort {
  const [name, direction] = (param ?? '').split('-');
  const key = ALERT_SORT_KEYS.find((sortKey) => sortKey === name);
  return key ? { key, isDescending: direction === 'desc' } : DEFAULT_ALERT_SORT;
}

/** By each alert's text, in the order of the alphabet; the ones without a text (not found, or not yet) stay last. */
export function sortByText(alerts: Alert[], textOf: (alert: Alert) => string, isDescending: boolean): Alert[] {
  const direction = isDescending ? -1 : 1;
  return alerts
    .map((alert) => ({ alert, text: textOf(alert) }))
    .sort((first, second) =>
      first.text && second.text
        ? direction * first.text.localeCompare(second.text, 'he')
        : Number(!first.text) - Number(!second.text),
    )
    .map(({ alert }) => alert);
}
