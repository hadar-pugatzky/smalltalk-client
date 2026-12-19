import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { APP_NONE } from '../consts/apps.consts';
import { toChatSummary, toSender } from '../domain/api-shape.util';
import { appHas } from '../domain/app-scope.util';
import { includesToday } from '../domain/day-label.util';
import { ChatroomService } from '../services/chatroom.service';
import { MessageService } from '../services/message.service';
import { ChatroomDto, MessageDto } from '../types/api.types';
import { ChatSummary, DateRange } from '../types/chat.types';
import { CallState } from '../types/search.types';
import { AppsStore } from './apps.store';
import { PeopleStore } from './people.store';

type ChatsState = {
  /** the current list, in server order */
  listIds: string[];
  /** every chat seen, by id */
  chatMap: Record<string, ChatSummary>;
  queryKey: string;
  callState: CallState;
};

export type ChatListQuery = { userId?: string; appScope: string; range: DateRange };

/**
 * Chat lists (`GET /chatroom`) and single chats (`GET /chatroom/:id`), without their messages. A chat shows at once;
 * its preview follows when its last message arrives (`GET /message/last-message`).
 */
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
      messageService = inject(MessageService),
      appsStore = inject(AppsStore),
      peopleStore = inject(PeopleStore),
    ) => {
      /** the loaded list's query and its chats' last message times, for the live updates */
      const list: { query: ChatListQuery | null; latestById: Map<string, string | null> } = {
        query: null,
        latestById: new Map(),
      };
      const upsert = (chats: ChatSummary[]): void => {
        if (chats.length) {
          patchState(store, {
            chatMap: { ...store.chatMap(), ...Object.fromEntries(chats.map((chat) => [chat.id, chat])) },
          });
        }
      };
      /** The room as a chat; until `last` is here it keeps the preview it had. */
      const toChat = (room: ChatroomDto, userId: string | undefined, last?: MessageDto): ChatSummary => {
        const known = store.chatMap()[room.id];
        const summary = toChatSummary(room, appsStore.appById(room.application) ?? APP_NONE, userId, last);
        const lastSender = summary.lastSender ?? known?.lastSender ?? { id: '', name: '' };
        return {
          ...summary,
          preview: summary.preview ?? known?.preview ?? '',
          lastSender: peopleStore.person(lastSender.id) ?? lastSender,
        };
      };
      /** Fills in one chat's preview; without the message the chat stays as it is. */
      const loadPreview = async (
        room: ChatroomDto,
        userId: string | undefined,
        isCurrent: () => boolean,
      ): Promise<void> => {
        const last = await firstValueFrom(messageService.last(room.id)).catch(() => null);
        if (last && isCurrent()) {
          peopleStore.addMissing([toSender(last)]);
          upsert([toChat(room, userId, last)]);
        }
      };
      return {
        chatById(id: string): ChatSummary | undefined {
          return store.chatMap()[id];
        },
        upsert,
        /** The chats and senders of search results. A chat already here stays as it is. */
        async addFound(rooms: ChatroomDto[], messages: MessageDto[]): Promise<void> {
          const senders = messages.map(toSender);
          await peopleStore.ensure([...rooms.flatMap((room) => room.all_users), ...senders.map((sender) => sender.id)]);
          peopleStore.addMissing(senders);
          upsert(rooms.filter((room) => !store.chatMap()[room.id]).map((room) => toChat(room, undefined)));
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
            const rooms = (await firstValueFrom(chatroomService.list(query.range, query.userId))).filter((room) =>
              appHas(query.appScope, room.application),
            );
            await peopleStore.ensure(rooms.flatMap((room) => room.all_users));
            if (store.queryKey() !== queryKey) {
              return;
            }
            list.query = query;
            list.latestById = new Map(rooms.map((room) => [room.id, room.latest_message_datetime]));
            upsert(rooms.map((room) => toChat(room, query.userId)));
            patchState(store, { listIds: rooms.map((room) => room.id), callState: 'loaded' });
            rooms.forEach((room) => void loadPreview(room, query.userId, () => store.queryKey() === queryKey));
          } catch (error) {
            if (store.queryKey() === queryKey) {
              patchState(store, { callState: { error: String(error) } });
            }
          }
        },
        /** Moves the recently active chats (newest first) to the top of the list, with their new time and preview. */
        async applyActive(rooms: ChatroomDto[]): Promise<void> {
          const queryKey = store.queryKey();
          const { query, latestById } = list;
          if (!query || store.callState() !== 'loaded' || !includesToday(query.range)) {
            return;
          }
          const active = rooms.filter(
            (room) =>
              appHas(query.appScope, room.application) && (!query.userId || room.all_users.includes(query.userId)),
          );
          const changed = active.filter((room) => latestById.get(room.id) !== room.latest_message_datetime);
          if (!changed.length) {
            return;
          }
          await peopleStore.ensure(changed.flatMap((room) => room.all_users));
          if (store.queryKey() !== queryKey || store.callState() !== 'loaded') {
            return;
          }
          changed.forEach((room) => latestById.set(room.id, room.latest_message_datetime));
          upsert(changed.map((room) => toChat(room, query.userId)));
          const activeIds = active.map((room) => room.id);
          patchState(store, { listIds: [...activeIds, ...store.listIds().filter((id) => !activeIds.includes(id))] });
          changed.forEach((room) => void loadPreview(room, query.userId, () => store.queryKey() === queryKey));
        },
        /** One chat, from the server; null when it is missing or not allowed. */
        async loadOne(id: string, userId?: string): Promise<ChatSummary | null> {
          const room = await firstValueFrom(chatroomService.one(id));
          if (!room) {
            return null;
          }
          await peopleStore.ensure(room.all_users);
          const chat = toChat(room, userId);
          upsert([chat]);
          void loadPreview(room, userId, () => store.chatMap()[id]?.owner === chat.owner);
          return chat;
        },
      };
    },
  ),
);
