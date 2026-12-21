import { AlertsView, Page } from '../types/app.types';
import { AppSource } from '../types/chat.types';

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
  translationOn: false,
  translationTimerId: null,
  viewer: null,
} as const;

/** Base path of smalltalk-server's API (`ng serve` proxies `/api` to it). */
export const API_BASE = '/api/v1';

/**
 * The queue board (תורים) is hidden for now, not removed (2026-12-19). Off: no side-nav item, page, shortcut, tour topic
 * or saved-search controls, and the queues' messages are not loaded. Set to true to bring it all back.
 */
export const isQueuesEnabled: boolean = false;

/** Pages a shared link can open (`page=` in the URL hash). */
export const URL_PAGES: Page[] = ['chats', 'profile', 'alerts', ...(isQueuesEnabled ? (['queues'] as const) : [])];

/** Parts of the alerts page a shared link can open (`av=` in the URL hash). */
export const URL_ALERTS_VIEWS: AlertsView[] = ['inbox', 'rules', 'form'];

/** Shown for an app id the user cannot see (not allowed, removed, or an old saved search's id). */
export const UNKNOWN_APP: AppSource = {
  id: 'unknown',
  name: 'אפליקציה לא זמינה',
  letter: '?',
  color: '#9aa3ad',
  chats: 0,
};
