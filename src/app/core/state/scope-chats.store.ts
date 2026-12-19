import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { APP_NONE } from '../consts/apps.consts';
import { toChatSummary } from '../domain/api-shape.util';
import { appHas } from '../domain/app-scope.util';
import { includesToday } from '../domain/day-label.util';
import { ChatroomService } from '../services/chatroom.service';
import { ChatroomDto } from '../types/api.types';
import { ChatSummary, DateRange } from '../types/chat.types';
import { CallState } from '../types/search.types';
import { AppsStore } from './apps.store';
import { PeopleStore } from './people.store';

type ScopeChatsState = { chats: ChatSummary[]; queryKey: string; callState: CallState };

/**
 * Every chat in the app scope and date range, whoever is picked (`GET /chatroom`): what the search pickers and the
 * keyboard / tour engines choose from. Names only: no previews and no messages.
 */
export const ScopeChatsStore = signalStore(
  { providedIn: 'root' },
  withState<ScopeChatsState>({ chats: [], queryKey: '', callState: 'init' }),
  withComputed((store) => ({
    chatMap: computed(() => new Map(store.chats().map((chat) => [chat.id, chat]))),
  })),
  withMethods(
    (
      store,
      chatroomService = inject(ChatroomService),
      appsStore = inject(AppsStore),
      peopleStore = inject(PeopleStore),
    ) => {
      /** the latest load, so that a second call for the same scope waits for it */
      const latest: { request: Promise<void> } = { request: Promise.resolve() };

      /** what is loaded, for the live updates */
      const scope: { current: { appScope: string; range: DateRange } | null } = { current: null };

      const toChat = (room: ChatroomDto): ChatSummary => ({
        ...toChatSummary(room, appsStore.appById(room.application) ?? APP_NONE, undefined, undefined),
        preview: '',
        lastSender: { id: '', name: '' },
      });

      const fetchChats = async (appScope: string, range: DateRange, queryKey: string): Promise<void> => {
        try {
          const rooms = (await firstValueFrom(chatroomService.list(range))).filter((room) =>
            appHas(appScope, room.application),
          );
          await peopleStore.ensure(rooms.flatMap((room) => room.all_users));
          if (store.queryKey() !== queryKey) {
            return;
          }
          patchState(store, { chats: rooms.map(toChat), callState: 'loaded' });
        } catch (error) {
          if (store.queryKey() === queryKey) {
            patchState(store, { callState: { error: String(error) } });
          }
        }
      };

      return {
        chatById(id: string): ChatSummary | undefined {
          return store.chatMap().get(id);
        },
        /** Adds the recently active chats that were not in the scope yet. */
        async applyActive(rooms: ChatroomDto[]): Promise<void> {
          const queryKey = store.queryKey();
          const { current } = scope;
          if (!current || store.callState() !== 'loaded' || !includesToday(current.range)) {
            return;
          }
          const added = rooms.filter(
            (room) => appHas(current.appScope, room.application) && !store.chatMap().has(room.id),
          );
          if (!added.length) {
            return;
          }
          await peopleStore.ensure(added.flatMap((room) => room.all_users));
          if (store.queryKey() === queryKey) {
            patchState(store, { chats: [...added.map(toChat), ...store.chats()] });
          }
        },
        /** Resolves when the scope's chats are here; a newer scope wins over an older one. */
        load(appScope: string, range: DateRange): Promise<void> {
          const queryKey = JSON.stringify([appScope, range.from, range.to]);
          const isCurrent = queryKey === store.queryKey() && typeof store.callState() !== 'object';
          if (isCurrent && store.callState() !== 'init') {
            return latest.request;
          }
          if (appScope === APP_NONE.id) {
            patchState(store, { chats: [], queryKey, callState: 'loaded' });
            latest.request = Promise.resolve();
            return latest.request;
          }
          scope.current = { appScope, range };
          patchState(store, { queryKey, callState: 'loading' });
          latest.request = fetchChats(appScope, range, queryKey);
          return latest.request;
        },
      };
    },
  ),
);
