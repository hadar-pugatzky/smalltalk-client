import { corpus, TIME_ZONE } from '../data/corpus.db';
import { Reads } from './read-receipts.util';
import { Queue, QueueItem, QueueStateLike, SeenRecord } from '../types/saved-searches.types';

/**
 * Queues (תורים): a queue sits on a saved search; the server pushes matching
 * messages in, and they stay until someone marks them seen (shared for the team).
 */
const format = (minutes: number) =>
  String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const cache: Record<string, QueueItem[]> = {};

function itemsOf(queue: Queue | null | undefined): QueueItem[] {
  if (!queue) {
    return [];
  }
  if (cache[queue.id]) {
    return cache[queue.id];
  }
  const words = (queue.words || []).map((word) => word.toLowerCase()),
    hits: any[] = [];
  if (words.length) {
    corpus.chats.forEach((chat) =>
      chat.days.forEach((chatDay) =>
        (chatDay.msgs || []).forEach((message) => {
          const text = message.text || '',
            lowerText = text.toLowerCase(),
            hitWord = words.find((word) => lowerText.includes(word));
          if (hitWord && message.t) {
            hits.push({
              chat,
              chatDay,
              message,
              hit: text.substr(lowerText.indexOf(hitWord), hitWord.length),
            });
          }
        }),
      ),
    );
  }
  hits.sort((first, second) => ((second.chatDay.iso || '') + second.message.t).localeCompare((first.chatDay.iso || '') + first.message.t));
  return (cache[queue.id] = hits.slice(0, queue.max || 99).map((hit, index) => {
    const [hours, minutes] = hit.message.t.split(':').map(Number),
      totalMinutes = Math.min(1439, hours * 60 + minutes + ((index * 7 + hit.message.id.length * 3) % 31) + 2);
    return {
      id: queue.id + '|' + hit.message.id,
      queueId: queue.id,
      chatId: hit.chat.id,
      messageId: hit.message.id,
      sender: hit.message.sender,
      hit: hit.hit,
      sent: hit.message.t,
      queuedTime: format(totalMinutes),
      day: hit.chatDay.date,
      queuedIsoDate: hit.chatDay.iso,
      key: (hit.chatDay.iso || '') + format(totalMinutes),
    };
  }));
}
const active = (queueState: QueueStateLike) => (queueState.queues || []).filter((queue) => queue.active);
const pending = (queueState: QueueStateLike, queueId: string) =>
  itemsOf((queueState.queues || []).find((queue) => queue.id === queueId)).filter(
    (queueItem) => !(queueState.queueSeen || {})[queueItem.id],
  );
const total = (queueState: QueueStateLike) =>
  active(queueState).reduce((sum, queue) => sum + pending(queueState, queue.id).length, 0);
function seed(queues: Queue[]): Record<string, SeenRecord> {
  const seen: Record<string, SeenRecord> = {},
    analystIds = ['a_ro', 'a_ta', 'a_mi'];
  queues.forEach((queue, index) => {
    const items = itemsOf(queue);
    if (items.length > 3) {
      seen[items[items.length - 1].id] = { by: analystIds[index % 3], at: '08:' + String(10 + index * 7) };
    }
  });
  return seen;
}
const now = () => {
  const date = new Date();
  return format(date.getHours() * 60 + date.getMinutes());
};
/* entry time: relative up to a week, then the date only */
const entryAt = (item: QueueItem) => (item.queuedIsoDate ? new Date(item.queuedIsoDate + 'T' + item.queuedTime + ':00') : null);
const entry = (item: QueueItem): string => {
  const enteredAt = entryAt(item);
  if (!enteredAt || isNaN(+enteredAt)) {
    return (item.day && item.day !== 'היום' ? item.day + ' ' : '') + TIME_ZONE(item.queuedTime);
  }
  const minutes = Math.max(0, Math.floor((Date.now() - +enteredAt) / 6e4));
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
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const daysAgo = Math.round((+now - +new Date(item.queuedIsoDate + 'T00:00:00')) / 864e5);
  if (daysAgo <= 1) {
    return 'אתמול';
  }
  if (daysAgo < 7) {
    return daysAgo === 2 ? 'לפני יומיים' : 'לפני ' + daysAgo + ' ימים';
  }
  const [year, month, day] = item.queuedIsoDate.split('-');
  return day + '.' + month + '.' + year.slice(2);
};
const entryFull = (item: QueueItem) => {
  const [year, month, day] = (item.queuedIsoDate || '').split('-');
  return 'נכנס לתור ' + (item.queuedIsoDate ? day + '.' + month + '.' + year.slice(2) + ' ' : '') + TIME_ZONE(item.queuedTime);
};
const owner = (queue: Queue) => (queue.mine ? 'שלי' : (Reads.byId[queue.owner!] || ({} as any)).name || 'צוות');
const byName = (id: string) => (id === 'me' ? 'על ידך' : 'ע״י ' + ((Reads.byId[id] || ({} as any)).name || 'חבר צוות'));

export const QueueModel = { itemsOf, active, pending, total, seed, now, entry, entryFull, owner, byName };

export const queuePanelName = (id: string) => {
  const person: any = corpus.people[id];
  return person ? person.baseName || person.name : id;
};
export const queuePanelMessageText = (message: any) =>
  (message && (message.text || (message.attach ? message.attach.name : ''))) || '';
