import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { Subscription, from, map, switchMap } from 'rxjs';
import { SearchService } from '../services/search.service';
import { AppsStore } from './apps.store';
import { ChatsStore } from './chats.store';
import {
  INITIAL_SEARCH_STATE,
  SEARCH_CANCELLED,
  SEARCH_TYPING_DEBOUNCE_MILLISECONDS,
  emptySearchSlice,
} from '../consts/search.consts';
import { DateRange } from '../types/chat.types';
import { RanQuery } from '../types/query.types';
import { ResultsSearchType, SearchPage, SearchQuery, SearchSlice, SearchType } from '../types/search.types';
import { isSearchLoading, sliceHasMore, toRanQuery, toSearchRequest, withPage } from '../domain/search.util';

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
    const ranQuery = computed<RanQuery | null>(() => {
      const type = activeResultsType();
      return type ? toRanQuery(store.searchMapper()[type], (chatId) => chatsStore.chatById(chatId)) : null;
    });
    return {
      activeResultsType,
      /** the active complex / general search as the result views use it */
      ranQuery,
      /** how many messages the active search matches on the server */
      resultsTotal: computed(() => {
        const type = activeResultsType();
        return type ? store.searchMapper()[type].total : 0;
      }),
      combinedSearchText: computed(() => store.searchMapper().combinedSearchQuery.query?.text ?? ''),
      chatSearchText: computed(() => store.searchMapper().chatSearch.query?.text ?? ''),
    };
  }),
  withMethods(
    (store, searchService = inject(SearchService), chatsStore = inject(ChatsStore), appsStore = inject(AppsStore)) => {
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

      /** loads the first or the next page; resolves with it, or with `null` on error (a superseded request never resolves) */
      const loadPage = (type: SearchType, isFirst: boolean): Promise<SearchPage | null> =>
        new Promise((resolve) => {
          requests.get(type)?.unsubscribe();
          const slice = store.searchMapper()[type];
          if (!slice.query) {
            resolve(null);
            return;
          }
          patchSlice(type, { callState: 'loading' });
          const request = toSearchRequest(type, slice.query, store.dateRange(), appsStore.applicationOrder());
          const position = isFirst ? {} : { matchedChats: slice.matchedChats, chatsLoaded: slice.chatsLoaded };
          requests.set(
            type,
            searchService
              .search({ ...request, ...position })
              .pipe(
                /* the hits' chats and people come first: a hit without its chat is not shown */
                switchMap((page) => from(chatsStore.addFound(page.rooms, page.messages)).pipe(map(() => page))),
              )
              .subscribe({
                next: (page) => {
                  patchSlice(type, (current) => withPage(current, page, isFirst));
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
        patchSlice(type, emptySearchSlice());
      };

      /** runs a search from its first page; complex and general search replace each other */
      const search = (type: SearchType, query: SearchQuery): Promise<SearchPage | null> => {
        stop(type);
        if (type === 'complexSearch' || type === 'generalSearch') {
          clear(type === 'complexSearch' ? 'generalSearch' : 'complexSearch');
        }
        patchSlice(type, { ...emptySearchSlice(), query });
        return loadPage(type, true);
      };

      /** a search typed into a box: the query updates at once, the request goes after a pause; empty text clears it */
      const searchTyped = (type: SearchType, query: SearchQuery): void => {
        stop(type);
        if (!query.text.trim()) {
          patchSlice(type, { ...emptySearchSlice(), query: query.text ? query : null });
          return;
        }
        patchSlice(type, { ...emptySearchSlice(), query, callState: 'loading' });
        typingTimers.set(
          type,
          setTimeout(() => {
            typingTimers.delete(type);
            loadPage(type, true);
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
          loadPage(type, false);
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
              loadPage(type, true);
            }
          });
        },
      };
    },
  ),
);
