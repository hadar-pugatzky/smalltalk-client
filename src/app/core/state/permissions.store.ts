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
     * An app scope (`'all'`, `'none'`, one id or `'id1,id2'`) the user may use as is; any id they may not see makes
     * the whole scope unusable, so a pasted link to a forbidden app falls back to the default.
     */
    canUseAppScope(appScope: string): boolean {
      if (appScope === 'all' || appScope === 'none') {
        return true;
      }
      const appIds = appScope.split(',').filter(Boolean);
      return appIds.length > 0 && appIds.every((appId) => store.allowedAppSet().has(appId));
    },
  })),
);
