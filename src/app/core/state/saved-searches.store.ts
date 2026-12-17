import { computed, inject } from '@angular/core';
import { signalStore, withComputed } from '@ngrx/signals';
import { SavedSearchService } from '../services/saved-search.service';
import { withRemoteCollection } from './remote-collection.feature';

/** Saved searches (`/saved-search`): the user's own and the team's shared ones. */
export const SavedSearchesStore = signalStore(
  { providedIn: 'root' },
  withRemoteCollection(() => inject(SavedSearchService), 'שמירת השינוי בחיפוש נכשלה'),
  withComputed((store) => ({
    mine: computed(() => store.entities().filter((savedSearch) => savedSearch.mine)),
    team: computed(() => store.entities().filter((savedSearch) => !savedSearch.mine)),
  })),
);
