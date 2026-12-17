import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { Nickname } from '../domain/nickname.util';
import { UserService } from '../services/user.service';
import { Person } from '../types/chat.types';

/** The most ids one `POST /user/bulk` takes. */
const PEOPLE_BULK_MAX = 500;

/**
 * Everyone the client has seen: every list and page brings the people it mentions. Nicknames rewrite these objects in
 * place (`Nickname.version` tells the views).
 */
export const PeopleStore = signalStore(
  { providedIn: 'root' },
  withState<{ people: Record<string, Person> }>({ people: {} }),
  withMethods((store, userService = inject(UserService)) => ({
    person(id: string): Person | undefined {
      return store.people()[id];
    },
    /** Adds or replaces people, with the current nicknames applied. */
    upsert(people: Record<string, Person>): void {
      const incoming = Object.values(people);
      if (incoming.length) {
        incoming.forEach(Nickname.applyTo);
        patchState(store, { people: { ...store.people(), ...people } });
      }
    },
    /** Loads the ids not seen yet. */
    async ensure(ids: string[]): Promise<void> {
      const missing = [...new Set(ids)].filter((id) => !store.people()[id]);
      const batches = Array.from({ length: Math.ceil(missing.length / PEOPLE_BULK_MAX) }, (_unused, index) =>
        missing.slice(index * PEOPLE_BULK_MAX, (index + 1) * PEOPLE_BULK_MAX),
      );
      const results = await Promise.all(batches.map((batch) => firstValueFrom(userService.bulk(batch))));
      results.forEach((people) => {
        Object.values(people).forEach(Nickname.applyTo);
        patchState(store, { people: { ...store.people(), ...people } });
      });
    },
  })),
);
