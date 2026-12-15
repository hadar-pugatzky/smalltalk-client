import { installBaseCorpus } from './base.corpus';
import { installExtendedCorpus } from './extended.corpus';
import { installQueueFeed } from './queue-feed.corpus';

/**
 * Builds the read-only investigative corpus exactly like the prototype did
 * (extended corpus → base corpus → queue feed) and returns a JSON-safe payload.
 * Object links (chat.app, chat.lastSender) are re-created on the client.
 */
/* built once, on first request */
const memo: { cached: any } = { cached: null };

export function buildCorpus(): any {
  if (memo.cached) {
    return memo.cached;
  }
  const g: any = {};
  installExtendedCorpus(g);
  installBaseCorpus(g);
  installQueueFeed(g);
  const D = g.STData;
  const apps = D.apps;
  const appById: Record<string, any> = {};
  apps.forEach((a: any) => (appById[a.id] = a));
  appById['none'] = D.appById.none;
  memo.cached = {
    apps,
    appNone: appById['none'],
    people: D.P,
    chats: D.chats.map((c: any) => {
      const { app, lastSender, ...rest } = c;
      return { ...rest, lastSenderId: lastSender ? lastSender.id : null };
    }),
    subjects: D.subjects,
    notifications: D.notifications,
    translators: D.translators,
    zones: D.zones,
    dateRange: D.dateRange,
    today: g.ST_TODAY,
  };
  return memo.cached;
}
