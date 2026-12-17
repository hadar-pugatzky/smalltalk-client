import { inject } from '@angular/core';
import { patchState, signalStoreFeature, type, withMethods, withState } from '@ngrx/signals';
import { setAllEntities, withEntities } from '@ngrx/signals/entities';
import { firstValueFrom } from 'rxjs';
import { ToastService } from '../services/toast.service';
import { RemoteCollectionApi } from '../types/saved-searches.types';
import { CallState } from '../types/search.types';

/** Client-side ids of entities the server has not answered for yet. */
const TEMPORARY_ID_PREFIX = 'tmp-';

export const isTemporaryId = (id: string): boolean => id.startsWith(TEMPORARY_ID_PREFIX);
export const temporaryId = (): string => TEMPORARY_ID_PREFIX + Date.now() + Math.random().toString(36).slice(2, 6);

/**
 * A list the server owns (`GET` / `POST` / `PATCH /:id` / `DELETE /:id`), held as entities. Every change shows at
 * once and is rolled back, with a toast, if the server refuses it.
 */
export function withRemoteCollection<Entity extends { id: string }>(
  injectApi: () => RemoteCollectionApi<Entity>,
  failureText: string,
) {
  return signalStoreFeature(
    withEntities({ entity: type<Entity>() }),
    withState<{ callState: CallState }>({ callState: 'init' }),
    withMethods((store, toastService = inject(ToastService), api = injectApi()) => {
      const restore = (previous: Entity[]): null => {
        patchState(store, setAllEntities(previous));
        toastService.push(failureText, 'info');
        return null;
      };
      const replace = (id: string, saved: Entity): void =>
        patchState(store, setAllEntities(store.entities().map((item) => (item.id === id ? saved : item))));
      return {
        async load(): Promise<void> {
          patchState(store, { callState: 'loading' });
          try {
            const entities = await firstValueFrom(api.list());
            patchState(store, setAllEntities(entities), { callState: 'loaded' });
          } catch (error) {
            patchState(store, { callState: { error: String(error) } });
          }
        },
        /** Shows `entity` (with a temporary id) at once; resolves to the saved one, or null when refused. */
        async add(entity: Entity, position: 'start' | 'end' = 'start'): Promise<Entity | null> {
          const previous = store.entities();
          patchState(store, setAllEntities(position === 'start' ? [entity, ...previous] : [...previous, entity]));
          const { id: _temporaryId, ...fields } = entity;
          try {
            const saved = await firstValueFrom(api.create(fields as Partial<Entity>));
            replace(entity.id, saved);
            return saved;
          } catch {
            return restore(previous);
          }
        },
        async update(id: string, patch: Partial<Entity>): Promise<void> {
          const previous = store.entities();
          patchState(store, setAllEntities(previous.map((item) => (item.id === id ? { ...item, ...patch } : item))));
          if (isTemporaryId(id)) {
            return;
          }
          try {
            replace(id, await firstValueFrom(api.update(id, patch)));
          } catch {
            restore(previous);
          }
        },
        async remove(id: string): Promise<void> {
          const previous = store.entities();
          patchState(store, setAllEntities(previous.filter((item) => item.id !== id)));
          if (isTemporaryId(id)) {
            return;
          }
          try {
            await firstValueFrom(api.remove(id));
          } catch {
            restore(previous);
          }
        },
      };
    }),
  );
}
