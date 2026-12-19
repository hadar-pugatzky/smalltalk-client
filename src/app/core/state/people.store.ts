import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { toPerson } from '../domain/api-shape.util';
import { Nickname } from '../domain/nickname.util';
import { UserService } from '../services/user.service';
import { Person } from '../types/chat.types';

/** The most ids one `POST /user/ids` is sent. */
const USER_IDS_BATCH_SIZE = 500;

/**
 * Everyone the client has seen. Lists and pages name people by id; `ensure` loads the ones not seen yet. Nicknames
 * rewrite these objects in place (`Nickname.version` tells the views).
 */
export const PeopleStore = signalStore(
  { providedIn: 'root' },
  withState<{ people: Record<string, Person> }>({ people: {} }),
  withMethods((store, userService = inject(UserService)) => {
    /** Adds or replaces people, with the current nicknames applied. */
    const upsert = (people: Record<string, Person>): void => {
      const incoming = Object.values(people);
      if (incoming.length) {
        incoming.forEach(Nickname.applyTo);
        patchState(store, { people: { ...store.people(), ...people } });
      }
    };
    const addMissing = (people: Person[]): void =>
      upsert(
        Object.fromEntries(
          people.filter((person) => !store.people()[person.id]).map((person): [string, Person] => [person.id, person]),
        ),
      );
    return {
      person(id: string): Person | undefined {
        return store.people()[id];
      },
      upsert,
      /** Adds the people not known yet (senders named only by their messages). */
      addMissing,
      /** Loads the ids not seen yet. */
      async ensure(ids: string[]): Promise<void> {
        const missing = [...new Set(ids)].filter((id) => !store.people()[id]);
        const batches = Array.from({ length: Math.ceil(missing.length / USER_IDS_BATCH_SIZE) }, (_unused, index) =>
          missing.slice(index * USER_IDS_BATCH_SIZE, (index + 1) * USER_IDS_BATCH_SIZE),
        );
        const results = await Promise.all(batches.map((batch) => firstValueFrom(userService.byIds(batch))));
        addMissing(results.flat().map(toPerson));
      },
    };
  }),
);
