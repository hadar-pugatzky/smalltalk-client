import { Person } from '../types/chat.types';

/* the people store's record, registered at boot (see CorpusService) */
const source: { people: () => Record<string, Person> } = { people: () => ({}) };

/**
 * Lets plain functions (the legacy client-side query engine, facet labels, queue names) read the people store
 * without an injector. Components inject `PeopleStore` instead.
 */
export function setPeopleSource(people: () => Record<string, Person>): void {
  source.people = people;
}

export const knownPeople = (): Record<string, Person> => source.people();

export const knownPerson = (id: string): Person | undefined => source.people()[id];
