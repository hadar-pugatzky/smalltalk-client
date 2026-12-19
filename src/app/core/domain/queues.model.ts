import { QueueItem, QueueStateLike } from '../types/saved-searches.types';
import { knownPerson } from './people-lookup.util';
import { TIME_ZONE } from './time-zone.util';

/** Queues (תורים): a saved search on the board, with the messages that match it, newest first. */
const itemsOf = (queueState: QueueStateLike, queueId: string): QueueItem[] =>
  queueState.queueLoads[queueId]?.items ?? [];
/** How many messages match, with the ones not loaded yet. */
const count = (queueState: QueueStateLike, queueId: string): number => queueState.queueLoads[queueId]?.total ?? 0;
const total = (queueState: QueueStateLike): number =>
  queueState.queues.reduce((sum, queue) => sum + count(queueState, queue.id), 0);

const shortDate = (isoDate: string): string => {
  const [year, month, day] = isoDate.split('-');
  return day + '.' + month + '.' + year.slice(2);
};
/** When the message was sent: relative up to a week, then the date only. */
const age = ({ isoDate, sent }: QueueItem): string => {
  const minutes = Math.max(0, Math.floor((Date.now() - +new Date(isoDate + 'T' + sent + ':00')) / 6e4));
  if (minutes < 1) {
    return 'עכשיו';
  }
  if (minutes < 60) {
    return minutes === 1 ? 'לפני דקה' : 'לפני ' + minutes + ' דק׳';
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return hours === 1 ? 'לפני שעה' : hours === 2 ? 'לפני שעתיים' : 'לפני ' + hours + ' שע׳';
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysAgo = Math.round((+today - +new Date(isoDate + 'T00:00:00')) / 864e5);
  if (daysAgo <= 1) {
    return 'אתמול';
  }
  if (daysAgo < 7) {
    return daysAgo === 2 ? 'לפני יומיים' : 'לפני ' + daysAgo + ' ימים';
  }
  return shortDate(isoDate);
};
const sentFull = ({ isoDate, sent }: QueueItem): string => 'נשלחה ' + shortDate(isoDate) + ' ' + TIME_ZONE(sent);

export const QueueModel = { itemsOf, count, total, age, sentFull };

export const queuePanelName = (id: string) => {
  const person: any = knownPerson(id);
  return person ? person.baseName || person.name : id;
};
export const queuePanelMessageText = (message: any) =>
  (message && (message.text || (message.attach ? message.attach.name : ''))) || '';
