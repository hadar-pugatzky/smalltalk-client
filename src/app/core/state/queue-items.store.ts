import { Injector, computed, effect, inject, untracked } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { QUEUE_ITEMS_FRESH_MILLISECONDS } from '../consts/queue-items.consts';
import { defaultDateRange } from '../domain/date-range.util';
import { mergeQueueItems, queueTerms, toQuery, toQueueItem } from '../domain/queue-items.util';
import { toAppIds, toSearchRequest } from '../domain/search.util';
import { SearchService } from '../services/search.service';
import { QueueLoad } from '../types/queue-items.types';
import { QueueStateLike, SavedSearch } from '../types/saved-searches.types';
import { AppsStore } from './apps.store';
import { ChatsStore } from './chats.store';
import { isTemporaryId } from './remote-collection.feature';
import { SavedSearchesStore } from './saved-searches.store';

const EMPTY_LOAD: QueueLoad = {
  searchKey: '',
  items: [],
  total: 0,
  matchedChats: [],
  chatsLoaded: 0,
  callState: 'init',
  loadedAt: 0,
};

/** Node ids are left out: the same query gets new ones each time it is read. */
const searchKeyOf = ({ tree, appId }: SavedSearch): string =>
  JSON.stringify([tree, appId], (key, value) => (key === 'id' ? undefined : value));

/**
 * The messages in the queues: the matches of each saved search on the board in the default date range, a few chats at
 * a time.
 */
export const QueueItemsStore = signalStore(
  { providedIn: 'root' },
  withState<{ loads: Record<string, QueueLoad> }>({ loads: {} }),
  withComputed((store, savedSearchesStore = inject(SavedSearchesStore)) => ({
    /** what `QueueModel` reads */
    queueState: computed<QueueStateLike>(() => ({
      queues: savedSearchesStore.queues(),
      queueLoads: store.loads(),
    })),
  })),
  withMethods(
    (
      store,
      savedSearchesStore = inject(SavedSearchesStore),
      chatsStore = inject(ChatsStore),
      appsStore = inject(AppsStore),
      searchService = inject(SearchService),
      injector = inject(Injector),
    ) => {
      /** the latest request of each queue; an older answer is dropped */
      const requests = new Map<string, symbol>();

      const loadOf = (queueId: string): QueueLoad => store.loads()[queueId] ?? EMPTY_LOAD;
      const setLoad = (queueId: string, patch: Partial<QueueLoad>): void =>
        patchState(store, { loads: { ...store.loads(), [queueId]: { ...loadOf(queueId), ...patch } } });

      const activeQueues = (): SavedSearch[] => savedSearchesStore.queues().filter((queue) => !isTemporaryId(queue.id));

      const loadPage = async (queueId: string, savedSearch: SavedSearch, isFirst: boolean): Promise<void> => {
        const searchKey = searchKeyOf(savedSearch);
        const previous = loadOf(queueId);
        const request = Symbol(queueId);
        requests.set(queueId, request);
        setLoad(queueId, {
          callState: 'loading',
          searchKey,
          /* items of another search do not stay while the new ones load */
          ...(previous.searchKey === searchKey ? {} : { ...EMPTY_LOAD, searchKey, callState: 'loading' }),
        });
        try {
          const query = toQuery(savedSearch);
          const firstPage = toSearchRequest(
            'complexSearch',
            { text: '', complexQuery: query, appIds: toAppIds(savedSearch.appId) },
            defaultDateRange(),
            appsStore.applicationOrder(),
          );
          const { matchedChats, chatsLoaded } = previous;
          const page = await firstValueFrom(
            searchService.search(isFirst ? firstPage : { ...firstPage, matchedChats, chatsLoaded }),
          );
          await chatsStore.addFound(page.rooms, page.messages);
          if (requests.get(queueId) !== request) {
            return;
          }
          const terms = queueTerms(query);
          const items = mergeQueueItems(
            isFirst ? [] : previous.items,
            page.messages.map((message) => toQueueItem(queueId, message, terms)),
          );
          const isComplete = page.chatsLoaded >= page.matchedChats.length;
          setLoad(queueId, {
            items,
            total: isComplete ? items.length : page.total,
            matchedChats: page.matchedChats,
            chatsLoaded: page.chatsLoaded,
            callState: 'loaded',
            loadedAt: Date.now(),
          });
        } catch (error) {
          if (requests.get(queueId) === request) {
            setLoad(queueId, { callState: { error: String(error) }, loadedAt: 0 });
          }
        }
      };

      return {
        loadOf,
        hasMore(queueId: string): boolean {
          const { chatsLoaded, matchedChats } = loadOf(queueId);
          return chatsLoaded < matchedChats.length;
        },
        /** Loads each queue now and again when its saved search changes. Call once the startup lists are here. */
        start(): void {
          effect(
            () => {
              const queues = activeQueues();
              untracked(() =>
                queues
                  .filter((queue) => loadOf(queue.id).searchKey !== searchKeyOf(queue))
                  .forEach((queue) => void loadPage(queue.id, queue, true)),
              );
            },
            { injector },
          );
        },
        /** Reads the queues again, except the ones loading or just loaded. */
        refresh(): void {
          activeQueues()
            .filter((queue) => {
              const { callState, loadedAt } = loadOf(queue.id);
              return callState !== 'loading' && Date.now() - loadedAt > QUEUE_ITEMS_FRESH_MILLISECONDS;
            })
            .forEach((queue) => void loadPage(queue.id, queue, true));
        },
        /** The next chats of one queue. */
        async loadMore(queueId: string): Promise<void> {
          const { callState, chatsLoaded, matchedChats } = loadOf(queueId);
          const queue = activeQueues().find(({ id }) => id === queueId);
          if (queue && callState !== 'loading' && chatsLoaded < matchedChats.length) {
            await loadPage(queueId, queue, false);
          }
        },
      };
    },
  ),
);
