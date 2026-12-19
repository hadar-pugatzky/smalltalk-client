import { MessageDto } from '../types/api.types';
import { Query } from '../types/query.types';
import { QueueItem, SavedSearch } from '../types/saved-searches.types';
import { runnableQuery } from './complex-request.util';
import { allTerms } from './query.engine';
import { toSearchHit } from './search.util';

/** The saved search as a query that can run. */
export const toQuery = ({ tree, appId, name }: SavedSearch): Query => ({
  tree,
  contacts: [],
  rooms: [],
  appId,
  name,
});

/** The words to mark in a queue's messages. */
export function queueTerms(query: Query): string[] {
  const tree = runnableQuery(query);
  return tree ? allTerms(tree) : [];
}

/** A matching message as a queue item. */
export function toQueueItem(queueId: string, message: MessageDto, terms: string[]): QueueItem {
  const hit = toSearchHit(message);
  const text = (hit.message.text ?? '').toLowerCase();
  return {
    id: queueId + '|' + hit.id,
    queueId,
    chatId: hit.chatId,
    messageId: hit.id,
    message: hit.message,
    sender: hit.message.sender,
    hit: terms.find((term) => text.includes(term.toLowerCase())) ?? '',
    sent: hit.message.t,
    day: hit.day.date,
    isoDate: hit.day.iso,
    key: hit.sentAt,
  };
}

/** Both lists without repeats, newest first. */
export function mergeQueueItems(current: QueueItem[], added: QueueItem[]): QueueItem[] {
  const itemsById = new Map([...current, ...added].map((item) => [item.id, item]));
  return [...itemsById.values()].sort((first, second) => second.key.localeCompare(first.key));
}
