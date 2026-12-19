import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { APP_NONE } from '../consts/apps.consts';
import { appHas } from '../domain/app-scope.util';
import { toSubjects } from '../domain/subjects.util';
import { ChatroomService } from '../services/chatroom.service';
import { DateRange, Person, Subject } from '../types/chat.types';
import { CallState } from '../types/search.types';
import { AppsStore } from './apps.store';
import { PeopleStore } from './people.store';

type UsersState = {
  users: Subject[];
  queryKey: string;
  callState: CallState;
};

/** The users column for an app scope and date range: the members of the chats (`GET /chatroom`) active in it. */
export const UsersStore = signalStore(
  { providedIn: 'root' },
  withState<UsersState>({ users: [], queryKey: '', callState: 'init' }),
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
      /** Does nothing when the same scope is already loaded or loading; a newer call wins over an older one. */
      async load(appScope: string, range: DateRange): Promise<void> {
        const queryKey = JSON.stringify([appScope, range.from, range.to]);
        if (queryKey === store.queryKey() && store.callState() !== 'init') {
          return;
        }
        if (appScope === APP_NONE.id) {
          patchState(store, { users: [], queryKey, callState: 'loaded' });
          return;
        }
        patchState(store, { queryKey, callState: 'loading' });
        try {
          const rooms = (await firstValueFrom(chatroomService.list(range))).filter((room) =>
            appHas(appScope, room.application),
          );
          await peopleStore.ensure(rooms.flatMap((room) => room.all_users));
          if (store.queryKey() !== queryKey) {
            return;
          }
          const users = toSubjects(rooms, peopleStore.people(), range, appsStore.applicationOrder());
          patchState(store, { users, callState: 'loaded' });
        } catch (error) {
          if (store.queryKey() === queryKey) {
            patchState(store, { callState: { error: String(error) } });
          }
        }
      },
    }),
  ),
);
