import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import { AlertService } from '../services/alert.service';
import { withRemoteCollection } from './remote-collection.feature';

/** The user's alerts (`/alert`). */
export const AlertsStore = signalStore(
  { providedIn: 'root' },
  withRemoteCollection(() => inject(AlertService), 'שמירת ההתראה נכשלה'),
);
