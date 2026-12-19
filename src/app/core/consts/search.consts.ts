import { SearchSlice, SearchState } from '../types/search.types';

/** Chats whose matches one page of a complex / general search loads. */
export const SEARCH_CHATS_PER_PAGE = 20;

/** Chats read at the same time while a page loads. */
export const PARALLEL_CHAT_LOADS = 4;

/** Messages per request while looking for a chat's matches. */
export const MATCH_PAGE_SIZE = 200;

/** Results per request of the search inside a contact's chats. */
export const CONTACT_SEARCH_PAGE_SIZE = 500;

/** The dates sent for a range without a start or an end. */
export const OPEN_RANGE_START = '1970-01-01T00:00:00.000Z';
export const OPEN_RANGE_END = '9999-12-31T23:59:59.999Z';

/** Wait after the last keystroke before a typed search (chats search, find in chat) is sent. */
export const SEARCH_TYPING_DEBOUNCE_MILLISECONDS = 250;

/** `CallState` error of a search the user cancelled. */
export const SEARCH_CANCELLED = 'cancelled';

export const emptySearchSlice = (): SearchSlice => ({
  ids: [],
  entityMap: {},
  query: null,
  callState: 'init',
  total: 0,
  matchedChats: [],
  chatsLoaded: 0,
});

export const INITIAL_SEARCH_STATE: SearchState = {
  dateRange: { from: null, to: null },
  searchMapper: {
    complexSearch: emptySearchSlice(),
    generalSearch: emptySearchSlice(),
    combinedSearchQuery: emptySearchSlice(),
    chatSearch: emptySearchSlice(),
  },
};
