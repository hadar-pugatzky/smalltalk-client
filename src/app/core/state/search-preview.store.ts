import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { Subscription, from, map, switchMap } from 'rxjs';
import { SEARCH_PREVIEW_LIMIT } from '../consts/search-preview.consts';
import { SEARCH_TYPING_DEBOUNCE_MILLISECONDS } from '../consts/search.consts';
import { textQuery } from '../domain/query.engine';
import { toAppIds, toSearchHit, toSearchRequest } from '../domain/search.util';
import { SearchService } from '../services/search.service';
import { DateRange } from '../types/chat.types';
import { SearchHit } from '../types/search.types';
import { AppsStore } from './apps.store';
import { ChatsStore } from './chats.store';

/** The messages the top bar shows while a general search is being typed (one per chat). */
export const SearchPreviewStore = signalStore(
  { providedIn: 'root' },
  withState<{ hits: SearchHit[]; isLoading: boolean }>({ hits: [], isLoading: false }),
  withMethods(
    (store, searchService = inject(SearchService), chatsStore = inject(ChatsStore), appsStore = inject(AppsStore)) => {
      const pending: { timer?: ReturnType<typeof setTimeout>; request?: Subscription } = {};
      const stop = (): void => {
        clearTimeout(pending.timer);
        pending.request?.unsubscribe();
      };
      return {
        clear(): void {
          stop();
          patchState(store, { hits: [], isLoading: false });
        },
        /** Asks the server after a pause in typing; a newer call replaces an older one. */
        typed(text: string, appId: string, range: DateRange): void {
          stop();
          patchState(store, { isLoading: true });
          pending.timer = setTimeout(() => {
            const query = { text, complexQuery: textQuery(text, appId), appIds: toAppIds(appId) };
            pending.request = searchService
              .preview(
                toSearchRequest('generalSearch', query, range, appsStore.applicationOrder()),
                SEARCH_PREVIEW_LIMIT,
              )
              .pipe(switchMap((page) => from(chatsStore.addFound(page.rooms, page.messages)).pipe(map(() => page))))
              .subscribe({
                next: (page) => {
                  patchState(store, { hits: page.messages.map(toSearchHit), isLoading: false });
                },
                error: () => patchState(store, { hits: [], isLoading: false }),
              });
          }, SEARCH_TYPING_DEBOUNCE_MILLISECONDS);
        },
      };
    },
  ),
);
