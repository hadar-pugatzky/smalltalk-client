import { QueueDto, QueueFieldsDto, SavedSearch } from '../types/saved-searches.types';
import { fromComplexCondition, runnableTree, toComplexCondition } from './complex-request.util';
import { newGroup } from './query.engine';
import { QueryGroup } from '../types/query.types';

export function toSavedSearch({ id, name, query, application, admins, createdAt }: QueueDto): SavedSearch {
  const appId = typeof application === 'string' ? application : (application?.id ?? '');
  return { id, name, appId, admins, createdAt, tree: fromComplexCondition(query) };
}

/** The parts of a saved search that were given, as the request's fields. */
export function toQueueFields({ name, appId, admins, tree }: Partial<SavedSearch>): Partial<QueueFieldsDto> {
  return {
    ...(name === undefined ? {} : { name }),
    ...(appId === undefined ? {} : { application: appId }),
    ...(admins === undefined ? {} : { admins }),
    ...(tree === undefined
      ? {}
      : { query: toComplexCondition((runnableTree(tree) as QueryGroup | null) ?? newGroup('AND')) }),
  };
}

/** Who a saved search belongs to: the name part of its first admin's email. */
export const ownerName = ({ admins }: SavedSearch): string => (admins[0] ?? '').split('@')[0] || 'צוות';
