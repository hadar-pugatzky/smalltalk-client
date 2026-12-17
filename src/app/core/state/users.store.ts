import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { APP_ALL, APP_NONE } from '../consts/apps.consts';
import { UserService } from '../services/user.service';
import { DateRange, Person, Subject } from '../types/chat.types';
import { CallState } from '../types/search.types';
import { AppsStore } from './apps.store';
import { PeopleStore } from './people.store';

type UsersState = {
  users: Subject[];
  queryKey: string;
  callState: CallState;
  /** users per application, any date (the app picker's counts) */
  appUserCounts: Record<string, number>;
};

/** The users column (`GET /user`) for an app scope and date range. */
export const UsersStore = signalStore(
  { providedIn: 'root' },
  withState<UsersState>({ users: [], queryKey: '', callState: 'init', appUserCounts: {} }),
  withComputed((store) => ({
    userMap: computed(() => new Map(store.users().map((user) => [user.id, user]))),
  })),
  withMethods(
    (store, userService = inject(UserService), peopleStore = inject(PeopleStore), appsStore = inject(AppsStore)) => ({
      userById(id: string): Subject | undefined {
        return store.userMap().get(id);
      },
      /** A user of the current list, or else anyone known by that id (a pasted link may name a user of another scope). */
      userOrPerson(id: string): Person | undefined {
        return store.userMap().get(id) ?? peopleStore.person(id);
      },
      async loadAppCounts(): Promise<void> {
        try {
          const users = await firstValueFrom(userService.list(APP_ALL.id, { from: null, to: null }));
          const appUserCounts = users
            .flatMap((user) => user.appIds)
            .reduce<Record<string, number>>((counts, appId) => ({ ...counts, [appId]: (counts[appId] ?? 0) + 1 }), {});
          patchState(store, { appUserCounts });
        } catch {
          /* the picker shows no counts */
        }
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
          const loaded = await firstValueFrom(userService.list(appScope, range));
          if (store.queryKey() !== queryKey) {
            return;
          }
          /* a user's apps in app order: the first one picks their group when several apps are shown */
          const order = appsStore.applicationOrder();
          const users = loaded.map((user) => ({
            ...user,
            appIds: [...user.appIds].sort((first, second) => order.indexOf(first) - order.indexOf(second)),
          }));
          peopleStore.upsert(Object.fromEntries(users.map((user): [string, Person] => [user.id, user])));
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
