import { TIME_ZONES } from '../consts/time-zones.consts';
import { AppSource, Chat, CorpusDto, DateRange, Db } from '../types/chat.types';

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

export function hydrateCorpus(dto: CorpusDto): void {
  const byId: Record<string, AppSource> = {};
  dto.apps.forEach((appSource) => (byId[appSource.id] = appSource));
  byId['none'] = dto.appNone;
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
