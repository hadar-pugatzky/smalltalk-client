import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom, forkJoin } from 'rxjs';
import { APP_ALL, APP_MULTI_COLOR, APP_NONE } from '../consts/apps.consts';
import { avatarColor, avatarLetter } from '../domain/avatar.util';
import { ApplicationService } from '../services/application.service';
import { ChatroomService } from '../services/chatroom.service';
import { ChatroomDto } from '../types/api.types';
import { AppSource } from '../types/chat.types';
import { CallState } from '../types/search.types';

type AppsState = {
  applications: AppSource[];
  /** users per application, any date (the app picker's counts) */
  userCounts: Record<string, number>;
  callState: CallState;
};

/** A name for a scope of several apps: both names for two, a count for more. */
function multiAppName(applications: AppSource[]): string {
  return applications.length === 2
    ? applications.map((application) => application.name).join(' + ')
    : `${applications.length} אפליקציות`;
}

/** The applications the user may see (`GET /application`), with their chat counts. Loaded once at startup. */
export const AppsStore = signalStore(
  { providedIn: 'root' },
  withState<AppsState>({ applications: [], userCounts: {}, callState: 'init' }),
  withComputed((store) => ({
    /** the app picker's list: every app first, then the apps in id order */
    apps: computed<AppSource[]>(() => [
      {
        ...APP_ALL,
        chats: store.applications().reduce((total, application) => total + application.chats, 0),
      },
      ...store.applications(),
    ]),
    applicationById: computed(() => new Map(store.applications().map((application) => [application.id, application]))),
    applicationOrder: computed(() => store.applications().map((application) => application.id)),
  })),
  withMethods((store, applicationService = inject(ApplicationService), chatroomService = inject(ChatroomService)) => ({
    async load(): Promise<void> {
      patchState(store, { callState: 'loading' });
      try {
        const [applications, rooms] = await firstValueFrom(
          forkJoin([applicationService.list(), chatroomService.list({ from: null, to: null })]),
        );
        const roomsOf = (applicationId: string): ChatroomDto[] =>
          rooms.filter((room) => room.application === applicationId);
        /* id order, as the bootstrap had it: multi-app keys in pasted links stay the same */
        const sources = applications
          .map((application) => ({
            id: application.id,
            name: application.title,
            letter: avatarLetter(application.title),
            color: avatarColor(application.id),
            chats: roomsOf(application.id).length,
          }))
          .sort((first, second) => first.id.localeCompare(second.id));
        const userCounts = Object.fromEntries(
          sources.map(({ id }) => [id, new Set(roomsOf(id).flatMap((room) => room.all_users)).size]),
        );
        patchState(store, { applications: sources, userCounts, callState: 'loaded' });
      } catch (error) {
        patchState(store, { callState: { error: String(error) } });
      }
    },
    /** An app, `'all'`, `'none'`, or a scope of several (`'id1,id2'`, every id visible); otherwise undefined. */
    appById(id: string | null | undefined): AppSource | undefined {
      if (!id) {
        return undefined;
      }
      if (id === APP_ALL.id) {
        return store.apps()[0];
      }
      if (id === APP_NONE.id) {
        return APP_NONE;
      }
      if (!id.includes(',')) {
        return store.applicationById().get(id);
      }
      const ids = id.split(',');
      const applications = ids.map((applicationId) => store.applicationById().get(applicationId));
      if (!applications.every((application) => !!application)) {
        return undefined;
      }
      const scope = applications as AppSource[];
      return {
        id,
        multi: true,
        ids,
        letter: String(ids.length),
        color: APP_MULTI_COLOR,
        name: multiAppName(scope),
        chats: scope.reduce((total, application) => total + application.chats, 0),
      };
    },
    /** The canonical key of a set of apps (id order), `'none'` when none is visible. */
    appKey(appIds: string[]): string {
      const order = store.applicationOrder();
      const unique = [...new Set(appIds)]
        .filter((appId) => store.applicationById().has(appId))
        .sort((first, second) => order.indexOf(first) - order.indexOf(second));
      return unique.length ? unique.join(',') : APP_NONE.id;
    },
  })),
);
