import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { QueueService } from '../services/queue.service';
import { ToastService } from '../services/toast.service';
import { QueueStateLike, SeenRecord } from '../types/saved-searches.types';
import { withRemoteCollection } from './remote-collection.feature';

/** `by` of the signed-in user's own seen marks. */
const SEEN_BY_ME = 'me';

/** Queues (`/queue`) and the team's seen marks on their items (`/queue/seen`). */
export const QueuesStore = signalStore(
  { providedIn: 'root' },
  withRemoteCollection(() => inject(QueueService), 'שמירת התור נכשלה'),
  withState<{ seen: Record<string, SeenRecord> }>({ seen: {} }),
  withComputed((store) => ({
    /** what `QueueModel` reads */
    queueState: computed<QueueStateLike>(() => ({ queues: store.entities(), queueSeen: store.seen() })),
  })),
  withMethods((store, queueService = inject(QueueService), toastService = inject(ToastService)) => ({
    async loadSeen(): Promise<void> {
      try {
        patchState(store, { seen: await firstValueFrom(queueService.seen()) });
      } catch {
        /* the board still works; nothing is marked */
      }
    },
    /** Takes the items out of the queue for the whole team. */
    async markSeen(itemIds: string[], at: string): Promise<void> {
      const previous = store.seen();
      const marks = itemIds.reduce<Record<string, SeenRecord>>(
        (seen, itemId) => ({ ...seen, [itemId]: { by: SEEN_BY_ME, at } }),
        {},
      );
      patchState(store, { seen: { ...previous, ...marks } });
      try {
        await firstValueFrom(queueService.markSeen(itemIds, at));
      } catch {
        patchState(store, { seen: previous });
        toastService.push('הסימון כנראה נכשל', 'info');
      }
    },
    /** Puts an item back in the queue. */
    async markUnseen(itemId: string): Promise<void> {
      const previous = store.seen();
      const { [itemId]: _removed, ...rest } = previous;
      patchState(store, { seen: rest });
      try {
        await firstValueFrom(queueService.markUnseen(itemId));
      } catch {
        patchState(store, { seen: previous });
        toastService.push('החזרת הפריט לתור נכשלה', 'info');
      }
    },
  })),
);
