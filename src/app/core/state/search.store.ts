import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { Subscription } from 'rxjs';
import { SearchService } from '../services/search.service';
import { ChatsStore } from './chats.store';
import {
  INITIAL_SEARCH_STATE,
  SEARCH_CANCELLED,
  SEARCH_TYPING_DEBOUNCE_MILLISECONDS,
  emptySearchSlice,
} from '../consts/search.consts';
import { DateRange } from '../types/chat.types';
import { MatchRecord, RanQuery } from '../types/query.types';
import { ResultsSearchType, SearchPage, SearchQuery, SearchSlice, SearchType } from '../types/search.types';
import {
  generatedTextMatches,
  isSearchLoading,
  sliceHasMore,
  toRanQuery,
  toSearchRequest,
  withPage,
} from '../domain/search.util';

const SEARCH_TYPES: SearchType[] = ['complexSearch', 'generalSearch', 'combinedSearchQuery', 'chatSearch'];

/**
 * The four searches (see `SearchType`), one slice each: hits as entities, the query, the call state and the paging.
 * The date range is shared and sent with every search; changing it re-runs every search that has a query.
 */
export const SearchStore = signalStore(
  { providedIn: 'root' },
  withState(INITIAL_SEARCH_STATE),
  withComputed((store, chatsStore = inject(ChatsStore)) => {
    /** complex and general search share the results list; only one of them has a query at a time */
    const activeResultsType = computed<ResultsSearchType | null>(() =>
      store.searchMapper().complexSearch.query
        ? 'complexSearch'
        : store.searchMapper().generalSearch.query
          ? 'generalSearch'
          : null,
    );
    /** TEMPORARY: the active search's matches in browser-generated text, which the server cannot see */
    const generatedMatches = computed<MatchRecord[]>(() => {
      const type = activeResultsType();
      const complexQuery = type ? store.searchMapper()[type].query?.complexQuery : null;
      return complexQuery ? generatedTextMatches(complexQuery, store.dateRange()) : [];
    });
    const ranQuery = computed<RanQuery | null>(() => {
      const type = activeResultsType();
      return type
        ? toRanQuery(store.searchMapper()[type], (chatId) => chatsStore.chatById(chatId), generatedMatches())
        : null;
    });
    return {
      activeResultsType,
      /** the active complex / general search as the result views use it */
      ranQuery,
      /** the active search's total: the server's, plus generated-text matches it does not have loaded */
      resultsTotal: computed(() => {
        const type = activeResultsType();
        if (!type) {
          return 0;
        }
        const slice = store.searchMapper()[type];
        const extraCount = generatedMatches().filter((matchRecord) => !slice.entityMap[matchRecord.message.id]).length;
        return slice.total + extraCount;
      }),
      combinedSearchText: computed(() => store.searchMapper().combinedSearchQuery.query?.text ?? ''),
      chatSearchText: computed(() => store.searchMapper().chatSearch.query?.text ?? ''),
    };
  }),
  withMethods((store, searchService = inject(SearchService), chatsStore = inject(ChatsStore)) => {
    const requests = new Map<SearchType, Subscription>();
    const typingTimers = new Map<SearchType, ReturnType<typeof setTimeout>>();

    const patchSlice = (
      type: SearchType,
      patch: Partial<SearchSlice> | ((slice: SearchSlice) => Partial<SearchSlice>),
    ): void =>
      patchState(store, (state) => {
        const slice = state.searchMapper[type];
        return {
          searchMapper: {
            ...state.searchMapper,
            [type]: { ...slice, ...(typeof patch === 'function' ? patch(slice) : patch) },
          },
        };
      });

    const stop = (type: SearchType): void => {
      requests.get(type)?.unsubscribe();
      requests.delete(type);
      clearTimeout(typingTimers.get(type));
      typingTimers.delete(type);
    };

    /** loads the page at `skip`; resolves with it, or with `null` on error (a superseded request never resolves) */
    const loadPage = (type: SearchType, skip: number): Promise<SearchPage | null> =>
      new Promise((resolve) => {
        requests.get(type)?.unsubscribe();
        const slice = store.searchMapper()[type];
        if (!slice.query) {
          resolve(null);
          return;
        }
        patchSlice(type, { callState: 'loading' });
        const request = toSearchRequest(type, slice.query, store.dateRange(), skip, slice.limit);
        requests.set(
          type,
          searchService.search(request).subscribe({
            next: (page) => {
              chatsStore.upsertDtos(Object.values(page.chats), page.people);
              patchSlice(type, (current) => withPage(current, page, skip));
              resolve(page);
            },
            error: (error) => {
              patchSlice(type, { callState: { error: error?.message || 'search failed' } });
              resolve(null);
            },
          }),
        );
      });

    const clear = (type: SearchType): void => {
      stop(type);
      patchSlice(type, emptySearchSlice(type));
    };

    /** runs a search from its first page; complex and general search replace each other */
    const search = (type: SearchType, query: SearchQuery): Promise<SearchPage | null> => {
      stop(type);
      if (type === 'complexSearch' || type === 'generalSearch') {
        clear(type === 'complexSearch' ? 'generalSearch' : 'complexSearch');
      }
      patchSlice(type, { ...emptySearchSlice(type), query });
      return loadPage(type, 0);
    };

    /** a search typed into a box: the query updates at once, the request goes after a pause; empty text clears it */
    const searchTyped = (type: SearchType, query: SearchQuery): void => {
      stop(type);
      if (!query.text.trim()) {
        patchSlice(type, { ...emptySearchSlice(type), query: query.text ? query : null });
        return;
      }
      patchSlice(type, { ...emptySearchSlice(type), query, callState: 'loading' });
      typingTimers.set(
        type,
        setTimeout(() => {
          typingTimers.delete(type);
          loadPage(type, 0);
        }, SEARCH_TYPING_DEBOUNCE_MILLISECONDS),
      );
    };

    return {
      search,
      searchTyped,
      clear,
      loadMore(type: SearchType): void {
        const slice = store.searchMapper()[type];
        if (!slice.query || isSearchLoading(slice) || !sliceHasMore(slice)) {
          return;
        }
        loadPage(type, slice.ids.length);
      },
      /** runs the search again from its first page, with the same query */
      retry(type: SearchType): Promise<SearchPage | null> {
        const query = store.searchMapper()[type].query;
        return query ? search(type, query) : Promise.resolve(null);
      },
      /** stops the request in flight; the hits loaded so far stay */
      cancel(type: SearchType): void {
        stop(type);
        patchSlice(type, (slice) => (isSearchLoading(slice) ? { callState: { error: SEARCH_CANCELLED } } : {}));
      },
      /** the range sent with every search; re-runs the searches that have a query */
      setDateRange(dateRange: DateRange, isRerun = true): void {
        patchState(store, { dateRange });
        if (!isRerun) {
          return;
        }
        SEARCH_TYPES.forEach((type) => {
          if (store.searchMapper()[type].query?.text.trim() || store.searchMapper()[type].query?.complexQuery) {
            stop(type);
            loadPage(type, 0);
          }
        });
      },
    };
  }),
);
