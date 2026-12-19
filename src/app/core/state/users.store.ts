import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { APP_NONE } from '../consts/apps.consts';
import { appHas } from '../domain/app-scope.util';
import { includesToday } from '../domain/day-label.util';
import { toSubjects } from '../domain/subjects.util';
import { ChatroomService } from '../services/chatroom.service';
import { ChatroomDto } from '../types/api.types';
import { DateRange, Person, Subject } from '../types/chat.types';
import { CallState } from '../types/search.types';
import { AppsStore } from './apps.store';
import { PeopleStore } from './people.store';

type UsersState = {
  users: Subject[];
  /** the chats the users were read from, and for which scope */
  rooms: ChatroomDto[];
  scope: { appScope: string; range: DateRange } | null;
  queryKey: string;
  callState: CallState;
};

/** The users column for an app scope and date range: the members of the chats (`GET /chatroom`) active in it. */
export const UsersStore = signalStore(
  { providedIn: 'root' },
  withState<UsersState>({ users: [], rooms: [], scope: null, queryKey: '', callState: 'init' }),
  withComputed((store) => ({
    userMap: computed(() => new Map(store.users().map((user) => [user.id, user]))),
  })),
  withMethods(
    (
      store,
      chatroomService = inject(ChatroomService),
      peopleStore = inject(PeopleStore),
      appsStore = inject(AppsStore),
    ) => ({
      userById(id: string): Subject | undefined {
        return store.userMap().get(id);
      },
      /** A user of the current list, or else anyone known by that id (a pasted link may name a user of another scope). */
      userOrPerson(id: string): Person | undefined {
        return store.userMap().get(id) ?? peopleStore.person(id);
      },
      /** Moves the members of the recently active chats up, and adds the new ones. */
      async applyActive(activeRooms: ChatroomDto[]): Promise<void> {
        const queryKey = store.queryKey();
        const scope = store.scope();
        if (!scope || store.callState() !== 'loaded' || !includesToday(scope.range)) {
          return;
        }
        const latestById = new Map(store.rooms().map((room) => [room.id, room.latest_message_datetime]));
        const changed = activeRooms.filter(
          (room) =>
            appHas(scope.appScope, room.application) && latestById.get(room.id) !== room.latest_message_datetime,
        );
        if (!changed.length) {
          return;
        }
        await peopleStore.ensure(changed.flatMap((room) => room.all_users));
        if (store.queryKey() !== queryKey) {
          return;
        }
        const changedIds = new Set(changed.map((room) => room.id));
        const rooms = [...changed, ...store.rooms().filter((room) => !changedIds.has(room.id))];
        const users = toSubjects(rooms, peopleStore.people(), scope.range, appsStore.applicationOrder());
        patchState(store, { rooms, users });
      },
      /** Does nothing when the same scope is already loaded or loading; a newer call wins over an older one. */
      async load(appScope: string, range: DateRange): Promise<void> {
        const queryKey = JSON.stringify([appScope, range.from, range.to]);
        if (queryKey === store.queryKey() && store.callState() !== 'init') {
          return;
        }
        if (appScope === APP_NONE.id) {
          patchState(store, { users: [], rooms: [], scope: null, queryKey, callState: 'loaded' });
          return;
        }
        patchState(store, { scope: { appScope, range }, queryKey, callState: 'loading' });
        try {
          const rooms = (await firstValueFrom(chatroomService.list(range))).filter((room) =>
            appHas(appScope, room.application),
          );
          await peopleStore.ensure(rooms.flatMap((room) => room.all_users));
          if (store.queryKey() !== queryKey) {
            return;
          }
          const users = toSubjects(rooms, peopleStore.people(), range, appsStore.applicationOrder());
          patchState(store, { users, rooms, callState: 'loaded' });
        } catch (error) {
          if (store.queryKey() === queryKey) {
            patchState(store, { callState: { error: String(error) } });
          }
        }
      },
    }),
  ),
);
