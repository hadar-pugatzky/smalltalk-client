import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { PermissionsState } from '../types/auth.types';
import { AppsStore } from './apps.store';

const INITIAL_PERMISSIONS_STATE: PermissionsState = {
  email: '',
  username: '',
  userType: '',
  callState: 'init',
};

/** The signed-in user and the applications they may see (`GET /auth/me`; the list itself is `AppsStore`). Loaded once at startup. */
export const PermissionsStore = signalStore(
  { providedIn: 'root' },
  withState(INITIAL_PERMISSIONS_STATE),
  withComputed((_store, appsStore = inject(AppsStore)) => ({
    allowedAppSet: computed(() => new Set(appsStore.applicationOrder())),
  })),
  withMethods((store, authService = inject(AuthService)) => ({
    async load(): Promise<void> {
      patchState(store, { callState: 'loading' });
      try {
        const currentUser = await firstValueFrom(authService.me());
        patchState(store, { ...currentUser, callState: 'loaded' });
      } catch (error) {
        patchState(store, { callState: { error: String(error) } });
      }
    },
    canSeeApp(appId: string): boolean {
      return store.allowedAppSet().has(appId);
    },
    /**
     * An app scope the user may use as is: `'none'` or one app they may see. One app is chosen at a time, so a link or
     * a saved default with every app or several falls back to the default, like one to a forbidden app.
     */
    canUseAppScope(appScope: string): boolean {
      return appScope === 'none' || store.allowedAppSet().has(appScope);
    },
  })),
);
