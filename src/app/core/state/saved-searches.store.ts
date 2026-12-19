import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { setAllEntities } from '@ngrx/signals/entities';
import { firstValueFrom } from 'rxjs';
import {
  DEFAULT_QUEUE_COUNT,
  PINNED_SEARCHES_LOCAL_STORAGE,
  QUEUE_IDS_LOCAL_STORAGE,
} from '../consts/saved-searches.consts';
import { readLocalStorage, writeLocalStorage } from '../domain/local-storage.util';
import { SavedSearchService } from '../services/saved-search.service';
import { SavedSearch } from '../types/saved-searches.types';
import { PermissionsStore } from './permissions.store';
import { withRemoteCollection } from './remote-collection.feature';

/**
 * Saved searches (`/queues`): the user's own and everyone else's. Which of them are on the queue board and which are
 * favorites is kept in the browser, because the API has no place for it.
 */
export const SavedSearchesStore = signalStore(
  { providedIn: 'root' },
  withRemoteCollection(() => inject(SavedSearchService), 'שמירת השינוי בחיפוש נכשלה'),
  withState(() => ({
    pinnedIds: readLocalStorage<string[]>(PINNED_SEARCHES_LOCAL_STORAGE, []),
    /** `null` until the user picks */
    pickedQueueIds: readLocalStorage<string[] | null>(QUEUE_IDS_LOCAL_STORAGE, null),
  })),
  withComputed((store, permissionsStore = inject(PermissionsStore)) => {
    const isMine = (savedSearch: SavedSearch): boolean => savedSearch.admins.includes(permissionsStore.email());
    const mine = computed(() => store.entities().filter(isMine));
    return {
      mine,
      team: computed(() => store.entities().filter((savedSearch) => !isMine(savedSearch))),
      /** the saved searches on the queue board */
      queues: computed<SavedSearch[]>(
        () =>
          store.pickedQueueIds()?.flatMap((id) => store.entityMap()[id] ?? []) ?? mine().slice(0, DEFAULT_QUEUE_COUNT),
      ),
    };
  }),
  withMethods((store, savedSearchService = inject(SavedSearchService)) => ({
    isPinned: (id: string): boolean => store.pinnedIds().includes(id),
    isQueue: (id: string): boolean => store.queues().some((queue) => queue.id === id),
    togglePin(id: string): void {
      const pinnedIds = store.pinnedIds().includes(id)
        ? store.pinnedIds().filter((pinnedId) => pinnedId !== id)
        : [...store.pinnedIds(), id];
      writeLocalStorage(PINNED_SEARCHES_LOCAL_STORAGE, pinnedIds);
      patchState(store, { pinnedIds });
    },
    /** Puts the saved search on the queue board or takes it off. */
    toggleQueue(id: string): void {
      const queueIds = store.queues().map((queue) => queue.id);
      const pickedQueueIds = queueIds.includes(id) ? queueIds.filter((queueId) => queueId !== id) : [...queueIds, id];
      writeLocalStorage(QUEUE_IDS_LOCAL_STORAGE, pickedQueueIds);
      patchState(store, { pickedQueueIds });
    },
    /** Resolves to the user's copy, or `null` when the server refuses. */
    async duplicate(id: string): Promise<SavedSearch | null> {
      try {
        const copy = await firstValueFrom(savedSearchService.duplicate(id));
        patchState(store, setAllEntities([copy, ...store.entities()]));
        return copy;
      } catch {
        return null;
      }
    },
  })),
);
