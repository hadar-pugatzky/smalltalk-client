/** Filter-results layout variant (the prototype shipped "sidebar"). */
export const FILTERS_VARIANT: 'sidebar' | 'chips' | 'window' = 'sidebar';

/** Fields reset whenever the open chat context is dropped. */
export const CLOSED_CHAT = {
  activeChat: null,
  detailsOpen: false,
  detailsWide: false,
  markedMessageId: null,
  pendingScroll: null,
  chatSearchOpen: false,
  chatSearch: '',
  translationOn: false,
  translationTimerId: null,
  viewer: null,
} as const;

/** Base path of smalltalk-server's API (`ng serve` proxies `/api` to it). */
export const API_BASE = '/api/v1';
