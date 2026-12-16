import { TIME_ZONES } from '../consts/time-zones.consts';
import { PROTOTYPE_APP_NAMES } from '../consts/saved-searches.consts';
import { AppSource, Chat, CorpusDto, DateRange, Message, TimeZoneSetting, Db } from '../types/corpus.types';

export const corpus: Db = {
  apps: [],
  appById: {},
  people: {},
  chats: [],
  chatById: {},
  subjects: [],
  subjectById: {},
  notifications: [],
  translators: [],
  zones: TIME_ZONES,
  dateRange: { from: null, to: null },
  today: '',
};

const APP_ORDER: string[] = [];

export function hydrateCorpus(dto: CorpusDto): void {
  const byId: Record<string, AppSource> = {};
  dto.apps.forEach((appSource) => (byId[appSource.id] = appSource));
  byId['none'] = dto.appNone;
  APP_ORDER.splice(0, APP_ORDER.length, ...dto.apps.map((appSource) => appSource.id));
  corpus.apps = dto.apps;
  corpus.appById = new Proxy(byId, {
    get(target, key) {
      if (typeof key !== 'string' || key in target || !key.includes(',')) {
        return (target as any)[key];
      }
      const ids = key.split(',');
      if (!ids.every((id) => target[id] && id !== 'all' && id !== 'none')) {
        return undefined;
      }
      return {
        id: key,
        multi: true,
        ids,
        letter: String(ids.length),
        color: '#54656f',
        name: ids.length === 2 ? ids.map((id) => target[id].name).join(' + ') : ids.length + ' אפליקציות',
        chats: ids.reduce((total, id) => total + target[id].chats, 0),
      } as AppSource;
    },
  });
  corpus.people = dto.people;
  corpus.chats = dto.chats.map(
    ({ lastSenderId, ...chat }) => ({ ...chat, app: byId[chat.appId], lastSender: dto.people[lastSenderId] }) as Chat,
  );
  corpus.chatById = Object.fromEntries(corpus.chats.map((chat) => [chat.id, chat]));
  corpus.subjects = dto.subjects;
  corpus.subjectById = Object.fromEntries(dto.subjects.map((subject) => [subject.id, subject]));
  corpus.notifications = dto.notifications;
  corpus.translators = dto.translators;
  /* time zones are a client constant: the server sends none */
  corpus.zones = TIME_ZONES;
  corpus.dateRange = dto.dateRange;
  corpus.today = dto.today;
}

/* ---------- multi-app scope: 'all' | 'none' | 'wm' | 'wm,tg' ---------- */
export const appList = (id: string | null | undefined): string[] | null =>
  !id || id === 'all' ? null : id === 'none' ? [] : String(id).split(',');
export const appHas = (id: string, appId: string): boolean => {
  const list = appList(id);
  return !list || list.includes(appId);
};
/** A seed's prototype app key (`'wm'`, `'tg,sg'`) as the real app ids, matched by app name; unknown keys stay. */
export function resolvePrototypeAppKey(appKey: string): string {
  if (!appKey || appKey === 'all' || appKey === 'none') {
    return appKey;
  }
  const apps = Object.values(corpus.appById);
  return appKey
    .split(',')
    .map((key) => apps.find((app) => app.name === PROTOTYPE_APP_NAMES[key])?.id || key)
    .join(',');
}
export const appMulti = (id: string): boolean => id === 'all' || String(id || '').includes(',');
export const appKey = (appIds: string[]): string => {
  const unique = [...new Set(appIds)]
    .filter((appId) => corpus.appById[appId] && appId !== 'all' && appId !== 'none')
    .sort((first, second) => APP_ORDER.indexOf(first) - APP_ORDER.indexOf(second));
  return unique.length ? unique.join(',') : 'none';
};

/** a chat is "in range" when at least one of its messages falls inside the date range */
export const chatInRange = (chat: Chat, dateRange: DateRange | null): boolean =>
  !dateRange ||
  chat.days.some(
    (chatDay) =>
      chatDay.msgs &&
      chatDay.msgs.length &&
      (!dateRange.from || chatDay.iso >= dateRange.from) &&
      (!dateRange.to || chatDay.iso <= dateRange.to),
  );

/* ---------- timezone: a client-side visual shift of the stored HH:MM stamps ---------- */
export const timeZoneState = { base: 3, offset: 3 };
export function TIME_ZONE(time: any): any {
  if (typeof time !== 'string') {
    return time;
  }
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) {
    return time;
  }
  const delta = timeZoneState.offset - timeZoneState.base;
  if (!delta) {
    return time;
  }
  const baseHour = (+match[1] + Math.floor(delta) + 24) % 24;
  const rawMinutes = +match[2] + Math.round((delta % 1) * 60);
  /* minutes past the hour roll the hour forward or back */
  const carry = rawMinutes >= 60 ? 1 : rawMinutes < 0 ? -1 : 0;
  const minutes = rawMinutes - carry * 60;
  const hours = carry === 1 ? (baseHour + 1) % 24 : carry === -1 ? (baseHour + 23) % 24 : baseHour;
  return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0');
}
export function timeZoneLabel(timeZone: TimeZoneSetting): string {
  if (timeZone.mode === 'utc') {
    return 'UTC' + (timeZone.offset >= 0 ? '+' : '−') + Math.abs(timeZone.offset);
  }
  const zone = corpus.zones.find((candidate) => candidate.id === timeZone.zone) || corpus.zones[0];
  return zone.label;
}

/** short human description of any message type (list previews, reply quotes) */
export function describe(message: Message): string {
  if (message.deleted) {
    return '🚫 הודעה זו נמחקה';
  }
  if (message.sticker) {
    return message.sticker + ' מדבקה';
  }
  if (message.call) {
    return message.call.missed
      ? '📵 שיחה ' + (message.call.video ? 'וידאו ' : '') + 'שלא נענתה'
      : (message.call.video ? '📹 שיחת וידאו' : '📞 שיחה קולית') + (message.call.dur ? ' · ' + message.call.dur : '');
  }
  if (message.poll) {
    return '📊 סקר: ' + message.poll.question;
  }
  if (message.location) {
    return (message.location.live ? '📍 מיקום חי' : '📍 מיקום') + ' · ' + message.location.name;
  }
  if (message.contact) {
    return '👤 איש קשר: ' + message.contact.name;
  }
  if (message.text) {
    return message.text;
  }
  if (message.link) {
    return '🔗 ' + message.link.title;
  }
  if (message.attach) {
    const attachment = message.attach;
    const label = (
      {
        image: '📷 תמונה',
        video: '🎬 וידאו',
        gif: 'GIF',
        pdf: '📄 ',
        doc: '📄 ',
        xls: '📊 ',
        csv: '📊 ',
        ppt: '📽️ ',
        txt: '📝 ',
        zip: '🗜️ ',
        music: '🎵 ',
      } as any
    )[attachment.kind];
    if (attachment.kind === 'audio') {
      return attachment.voice ? '🎙️ הודעה קולית (' + attachment.dur + ')' : '🎙️ ' + attachment.name;
    }
    if (['pdf', 'doc', 'xls', 'csv', 'ppt', 'txt', 'zip', 'music'].includes(attachment.kind)) {
      return label + attachment.name;
    }
    return label || 'קובץ';
  }
  return message.translation || '';
}

/** a chat belongs to every member (Watson `chatrooms.all_users`), not to a single owner */
export const isChatMember = (chat: Chat, personId: string | null | undefined): boolean =>
  !!personId && chat.participants.includes(personId);

/**
 * The selected user is "me": each of their chats gets them as owner and their own messages become outgoing.
 * The data has no owner (a chat belongs to every member), so the side of a message depends on who is selected.
 */
export const assignOwner = (personId: string | null): void => {
  corpus.chats.forEach((chat) => {
    const owner = isChatMember(chat, personId) ? personId : null;
    chat.owner = owner;
    chat.days.forEach((day) =>
      day.msgs.forEach((message) => {
        message.dir = owner && message.sender === owner ? 'out' : 'in';
      }),
    );
  });
};

/** owner (collected target) of a chat */
export const ownerOf = (chatId: string): string | null => corpus.chatById[chatId]?.owner ?? null;

export const readLocalStorage = <T>(key: string, fallback: T): T => {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch {
    return fallback;
  }
};
export const writeLocalStorage = (key: string, value: any): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota */
  }
};
