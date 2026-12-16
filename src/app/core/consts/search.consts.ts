import { SearchSlice, SearchState, SearchType } from '../types/search.types';

/** Page size of each search. Find-in-chat and the chats search load all of one chat / contact at once. */
export const SEARCH_LIMITS: Record<SearchType, number> = {
  complexSearch: 200,
  generalSearch: 200,
  combinedSearchQuery: 500,
  chatSearch: 500,
};

/** Wait after the last keystroke before a typed search (chats search, find in chat) is sent. */
export const SEARCH_TYPING_DEBOUNCE_MILLISECONDS = 250;

/** `CallState` error of a search the user cancelled. */
export const SEARCH_CANCELLED = 'cancelled';

export const emptySearchSlice = (type: SearchType): SearchSlice => ({
  ids: [],
  entityMap: {},
  query: null,
  callState: 'init',
  skip: 0,
  limit: SEARCH_LIMITS[type],
  total: 0,
});

export const INITIAL_SEARCH_STATE: SearchState = {
  dateRange: { from: null, to: null },
  searchMapper: {
    complexSearch: emptySearchSlice('complexSearch'),
    generalSearch: emptySearchSlice('generalSearch'),
    combinedSearchQuery: emptySearchSlice('combinedSearchQuery'),
    chatSearch: emptySearchSlice('chatSearch'),
  },
};
