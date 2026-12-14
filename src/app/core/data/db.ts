import { AppSource, Chat, CorpusDto, DateRange, Message, Notification, Person, Subject, TzSetting, Zone } from '../models/corpus.models';

/**
 * In-memory corpus shared by the whole client (the prototype's `window.STData`).
 * Filled once at startup from `/api/bootstrap` (see CorpusService) and then read
 * synchronously everywhere — the corpus is read-only investigative data.
 */
export interface Db {
  apps: AppSource[];
  /** lookup by id; also resolves multi-app scopes such as "wm,tg" */
  appById: Record<string, AppSource>;
  P: Record<string, Person>;
  chats: Chat[];
  chatById: Record<string, Chat>;
  subjects: Subject[];
  subjectById: Record<string, Subject>;
  notifications: Notification[];
  translators: { id: string; name: string }[];
  zones: Zone[];
  dateRange: DateRange;
  today: string;
}

export const D: Db = {
  apps: [], appById: {}, P: {}, chats: [], chatById: {}, subjects: [], subjectById: {},
  notifications: [], translators: [], zones: [], dateRange: { from: null, to: null }, today: '',
};

let APP_ORDER: string[] = [];

export function hydrateCorpus(dto: CorpusDto): void {
  const byId: Record<string, AppSource> = {};
  dto.apps.forEach(a => (byId[a.id] = a));
  byId['none'] = dto.appNone;
  APP_ORDER = dto.apps.map(a => a.id);
  D.apps = dto.apps;
  D.appById = new Proxy(byId, {
    get(t, k) {
      if (typeof k !== 'string' || k in t || !k.includes(',')) return (t as any)[k];
      const ids = k.split(',');
      if (!ids.every(x => t[x] && x !== 'all' && x !== 'none')) return undefined;
      return {
        id: k, multi: true, ids, letter: String(ids.length), color: '#54656f',
        name: ids.length === 2 ? ids.map(x => t[x].name).join(' + ') : ids.length + ' אפליקציות',
        chats: ids.reduce((n, x) => n + t[x].chats, 0),
      } as AppSource;
    },
  });
  D.P = dto.people;
  D.chats = dto.chats.map(({ lastSenderId, ...c }) => ({ ...c, app: byId[c.appId], lastSender: dto.people[lastSenderId] }) as Chat);
  D.chatById = Object.fromEntries(D.chats.map(c => [c.id, c]));
  D.subjects = dto.subjects;
  D.subjectById = Object.fromEntries(dto.subjects.map(s => [s.id, s]));
  D.notifications = dto.notifications;
  D.translators = dto.translators;
  D.zones = dto.zones;
  D.dateRange = dto.dateRange;
  D.today = dto.today;
}

/* ---------- multi-app scope: 'all' | 'none' | 'wm' | 'wm,tg' ---------- */
export const appList = (id: string | null | undefined): string[] | null =>
  !id || id === 'all' ? null : id === 'none' ? [] : String(id).split(',');
export const appHas = (id: string, a: string): boolean => { const l = appList(id); return !l || l.includes(a); };
export const appMulti = (id: string): boolean => id === 'all' || String(id || '').includes(',');
export const appKey = (arr: string[]): string => {
  const s = [...new Set(arr)].filter(x => D.appById[x] && x !== 'all' && x !== 'none')
    .sort((a, b) => APP_ORDER.indexOf(a) - APP_ORDER.indexOf(b));
  return s.length ? s.join(',') : 'none';
};

/** a chat is "in range" when at least one of its messages falls inside the date range */
export const chatInRange = (c: Chat, r: DateRange | null): boolean =>
  !r || c.days.some(d => d.msgs && d.msgs.length && (!r.from || d.iso >= r.from) && (!r.to || d.iso <= r.to));

/* ---------- timezone: a client-side visual shift of the stored HH:MM stamps ---------- */
export const tzState = { base: 3, offset: 3 };
export function TZ(t: any): any {
  if (typeof t !== 'string') return t;
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return t;
  const delta = tzState.offset - tzState.base;
  if (!delta) return t;
  let h = (+m[1] + Math.floor(delta) + 24) % 24;
  let mi = +m[2] + Math.round((delta % 1) * 60);
  if (mi >= 60) { mi -= 60; h = (h + 1) % 24; } else if (mi < 0) { mi += 60; h = (h + 23) % 24; }
  return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
}
export function tzLabel(tz: TzSetting): string {
  if (tz.mode === 'utc') return 'UTC' + (tz.offset >= 0 ? '+' : '−') + Math.abs(tz.offset);
  const z = D.zones.find(x => x.id === tz.zone) || D.zones[0];
  return z.label;
}

/** short human description of any message type (list previews, reply quotes) */
export function describe(m: Message): string {
  if (m.deleted) return '🚫 הודעה זו נמחקה';
  if (m.sticker) return m.sticker + ' מדבקה';
  if (m.call) return (m.call.missed ? '📵 שיחה ' + (m.call.video ? 'וידאו ' : '') + 'שלא נענתה' : (m.call.video ? '📹 שיחת וידאו' : '📞 שיחה קולית') + (m.call.dur ? ' · ' + m.call.dur : ''));
  if (m.poll) return '📊 סקר: ' + m.poll.q;
  if (m.loc) return (m.loc.live ? '📍 מיקום חי' : '📍 מיקום') + ' · ' + m.loc.name;
  if (m.contact) return '👤 איש קשר: ' + m.contact.name;
  if (m.text) return m.text;
  if (m.link) return '🔗 ' + m.link.title;
  if (m.attach) {
    const a = m.attach;
    const lbl = ({ image: '📷 תמונה', video: '🎬 וידאו', gif: 'GIF', pdf: '📄 ', doc: '📄 ', xls: '📊 ', csv: '📊 ', ppt: '📽️ ', txt: '📝 ', zip: '🗜️ ', music: '🎵 ' } as any)[a.kind];
    if (a.kind === 'audio') return a.voice ? '🎙️ הודעה קולית (' + a.dur + ')' : '🎙️ ' + a.name;
    if (['pdf', 'doc', 'xls', 'csv', 'ppt', 'txt', 'zip', 'music'].includes(a.kind)) return lbl + a.name;
    return lbl || 'קובץ';
  }
  return m.tr || '';
}

/** owner (collected target) of a chat */
export const ownerOf = (chatId: string): string | null => D.chatById[chatId]?.owner ?? null;

export const readLS = <T>(k: string, fb: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
export const writeLS = (k: string, v: any): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota */ } };
