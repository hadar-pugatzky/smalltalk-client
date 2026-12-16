import { Page } from '../types/app.types';
import { AppSource } from '../types/corpus.types';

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

/** Pages a shared link can open (`page=` in the URL hash). */
export const URL_PAGES: Page[] = ['chats', 'profile', 'alerts', 'queues'];

/** Shown for an app id the user cannot see (not allowed, removed, or an old saved search's id). */
export const UNKNOWN_APP: AppSource = {
  id: 'unknown',
  name: 'אפליקציה לא זמינה',
  letter: '?',
  color: '#9aa3ad',
  chats: 0,
};
