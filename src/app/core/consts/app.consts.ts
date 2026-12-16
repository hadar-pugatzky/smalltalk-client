/** Filter-results layout variant (the prototype shipped "sidebar"). */
export const FILTERS_VARIANT: 'sidebar' | 'chips' | 'window' = 'sidebar';

/** Fields reset whenever the open chat context is dropped. */
export const CLOSED_CHAT = {
  activeChat: null,
  detailsOpen: false,
  detailsWide: false,
  markedMsg: null,
  pendingScroll: null,
  chatSearchOpen: false,
  chatSearch: '',
  transOn: false,
  transId: null,
  viewer: null,
} as const;
