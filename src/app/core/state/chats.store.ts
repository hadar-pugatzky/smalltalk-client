import { computed, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { APP_NONE } from '../consts/apps.consts';
import { ChatroomService } from '../services/chatroom.service';
import { ChatSummary, ChatSummaryDto, DateRange, Person } from '../types/chat.types';
import { CallState } from '../types/search.types';
import { AppsStore } from './apps.store';
import { PeopleStore } from './people.store';

/** The answers that mean "no such chat for this user": missing, not allowed, or not an id. */
const MISSING_CHAT_STATUSES = [400, 404];

type ChatsState = {
  /** the current list, in server order */
  listIds: string[];
  /** every chat seen, by id */
  chatMap: Record<string, ChatSummary>;
  queryKey: string;
  callState: CallState;
};

export type ChatListQuery = { userId?: string; appScope: string; range: DateRange };

/** Chat lists (`GET /chatroom`) and single chats (`GET /chatroom/:id`), without their messages. */
export const ChatsStore = signalStore(
  { providedIn: 'root' },
  withState<ChatsState>({ listIds: [], chatMap: {}, queryKey: '', callState: 'init' }),
  withComputed((store) => ({
    chats: computed<ChatSummary[]>(() => store.listIds().map((id) => store.chatMap()[id])),
  })),
  withMethods(
    (
      store,
      chatroomService = inject(ChatroomService),
      appsStore = inject(AppsStore),
      peopleStore = inject(PeopleStore),
    ) => {
      /** The app and the last sender as objects, from their stores. */
      const hydrate = ({ lastSenderId, ...chat }: ChatSummaryDto, people: Record<string, Person>): ChatSummary => ({
        ...chat,
        app: appsStore.appById(chat.appId) ?? APP_NONE,
        lastSender: people[lastSenderId] ?? peopleStore.person(lastSenderId) ?? { id: lastSenderId, name: '' },
      });
      const upsert = (chats: ChatSummary[]): void => {
        if (chats.length) {
          patchState(store, {
            chatMap: { ...store.chatMap(), ...Object.fromEntries(chats.map((chat) => [chat.id, chat])) },
          });
        }
      };
      return {
        chatById(id: string): ChatSummary | undefined {
          return store.chatMap()[id];
        },
        upsert,
        /** Server-shaped chats (from search results, say) into the store. */
        upsertDtos(chats: ChatSummaryDto[], people: Record<string, Person>): ChatSummary[] {
          peopleStore.upsert(people);
          const hydrated = chats.map((chat) => hydrate(chat, people));
          upsert(hydrated);
          return hydrated;
        },
        /** Does nothing when the same list is already loaded or loading; a newer call wins over an older one. */
        async loadList(query: ChatListQuery): Promise<void> {
          const queryKey = JSON.stringify([query.userId ?? '', query.appScope, query.range.from, query.range.to]);
          if (queryKey === store.queryKey() && store.callState() !== 'init') {
            return;
          }
          if (query.appScope === APP_NONE.id) {
            patchState(store, { listIds: [], queryKey, callState: 'loaded' });
            return;
          }
          patchState(store, { queryKey, callState: 'loading' });
          try {
            const { chats, people } = await firstValueFrom(
              chatroomService.list(query.appScope, query.range, query.userId),
            );
            if (store.queryKey() !== queryKey) {
              return;
            }
            peopleStore.upsert(people);
            const hydrated = chats.map((chat) => hydrate(chat, people));
            upsert(hydrated);
            patchState(store, { listIds: hydrated.map((chat) => chat.id), callState: 'loaded' });
          } catch (error) {
            if (store.queryKey() === queryKey) {
              patchState(store, { callState: { error: String(error) } });
            }
          }
        },
        /** One chat, from the server; null when it is missing or not allowed. */
        async loadOne(id: string, userId?: string): Promise<ChatSummary | null> {
          try {
            const { chat, people } = await firstValueFrom(chatroomService.one(id, userId));
            peopleStore.upsert(people);
            const hydrated = hydrate(chat, people);
            upsert([hydrated]);
            return hydrated;
          } catch (error) {
            if (error instanceof HttpErrorResponse && MISSING_CHAT_STATUSES.includes(error.status)) {
              return null;
            }
            throw error;
          }
        },
      };
    },
  ),
);
