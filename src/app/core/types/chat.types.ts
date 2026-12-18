export type FileKind =
  'image' | 'video' | 'gif' | 'pdf' | 'audio' | 'doc' | 'xls' | 'csv' | 'ppt' | 'txt' | 'zip' | 'music';

export type FileState = 'present' | 'requestable' | 'unavailable';

export type AppSource = {
  id: string;
  name: string;
  letter: string;
  color: string;
  chats: number;
  multi?: boolean;
  ids?: string[];
};

export type Person = {
  id: string;
  name: string;
  phone?: string;
  letter?: string;
  color?: string;
  subject?: boolean;
  /** display name without the "(id)" decoration */
  baseName?: string;
  /* nickname layer (see NickService) */
  nickname?: string | null;
  originalName?: string;
  originalBaseName?: string;
};

export type Attachment = {
  kind: FileKind;
  name: string;
  size?: string;
  state: FileState;
  dur?: string | null;
  voice?: boolean;
  caption?: string;
  pages?: number;
};

/** The message a reply quotes. */
export type MessageReply = { msgId: string; sender: string; text: string; kind?: FileKind; name?: string };

export type MessageCall = { video?: boolean; missed?: boolean; dur?: string };

export type PollOption = string | { t?: string; text?: string; votes?: number };

export type MessagePoll = { question: string; options: PollOption[] };

export type MessageLocation = { name: string; address?: string; live?: boolean; state?: string };

export type MessageContact = { name: string; phone?: string };

export type MessageLink = { url: string; title?: string; description?: string; site?: string };

export type MessageReaction = { emoji: string; count?: number; by?: string[] };

/** One transcript segment: the spoken text and its English translation (null when there is none). */
export type VoiceTranscriptSegment = [string, string | null];

export type VoiceTranscript = { language: string; segments: VoiceTranscriptSegment[] };

/** One page (or slide, sheet row, line) of text read out of an attachment. */
export type FileContentPage = { number: number; text: string };

/** Text read out of an attachment, kept on the message so every search reaches it. */
export type FileContent = { label: string; unit: string | null; pages: FileContentPage[]; text: string };

export type Message = {
  id: string;
  sender: string;
  dir: 'in' | 'out';
  t: string;
  text?: string;
  language?: string;
  translation?: string;
  attach?: Attachment;
  reactions: MessageReaction[];
  deleted?: boolean;
  edited?: boolean;
  sticker?: string;
  call?: MessageCall;
  poll?: MessagePoll;
  location?: MessageLocation;
  contact?: MessageContact;
  link?: MessageLink;
  reply?: MessageReply;
  forwarded?: boolean;
  voiceTranscript?: VoiceTranscript;
  voiceTranscriptText?: string;
  voiceTranscriptTranslation?: string;
  fileContent?: FileContent;
  stickerText?: string;
  transcript?: string;
};

export type ChatDay = {
  date: string;
  iso: string;
  msgs: Message[];
};

export type GalleryItem = Attachment & {
  id: string;
  msgId?: string;
  sender: string;
  time: string;
};

/** A chat's own fields, as the server sends them (no messages, files, or resolved app / sender). */
type ChatFields = {
  id: string;
  appId: string;
  type: 'group' | 'dm' | 'channel' | string;
  title: string;
  color: string;
  letter: string;
  participants: string[];
  online: string[];
  admins: string[];
  left: string[];
  time: string;
  unread: number;
  /** the selected user when they are a member, else null (see assignOwner) */
  owner: string | null;
  preview: string;
};

/** A chat as the chat list shows it: everything but its messages and files. */
export type ChatSummary = ChatFields & {
  app: AppSource;
  lastSender: Person;
};

/** The open chat: a summary with its messages and files. */
export type Chat = ChatSummary & {
  days: ChatDay[];
  gallery: GalleryItem[];
};

export type Subject = Person & {
  label?: string;
  device?: string;
  since?: string;
  chatIds: string[];
  nChats: number;
  nMsgs: number;
  appIds: string[];
  unread: number;
  lastIso: string;
  lastTime: string;
};

/** A chat as the server sends it: the app and the last sender are ids, resolved through the stores. */
export type ChatSummaryDto = ChatFields & { lastSenderId: string };

/** `GET /chatroom` */
export type ChatroomListDto = { chats: ChatSummaryDto[]; people: Record<string, Person> };

/** `GET /chatroom/:id` */
export type ChatroomOneDto = { chat: ChatSummaryDto; people: Record<string, Person> };

/** `GET /chatroom/:id/messages`: one page, in local days, oldest first. */
export type MessagePageDto = {
  days: ChatDay[];
  people: Record<string, Person>;
  hasOlder: boolean;
  hasNewer: boolean;
};

/** Where to read a page of messages from: the newest, or next to / around a message id. */
export type MessagePageCursor = { before?: string; after?: string; around?: string };

/** A Watson application as `GET /application` returns it. */
export type ApplicationDto = { _id: string; name: string; original_id: string };

export type Notification = {
  id: string;
  rule: string;
  hit: string;
  source: string;
  chatId: string;
  appId: string;
  sender: string;
  text: string;
  time: string;
  unread: boolean;
  targetMessageId: string | null;
};

export type Translator = { id: string; name: string };

export type Zone = { id: string; label: string; city: string; utcOffset: number };

export type DateRange = { from: string | null; to: string | null; preset?: string };

export type TimeZoneSetting = { mode: 'zone' | 'utc'; zone?: string; offset: number };

export type CorpusDto = {
  apps: AppSource[];
  appNone: AppSource;
  people: Record<string, Person>;
  chats: (ChatFields & { days: ChatDay[]; gallery: GalleryItem[]; lastSenderId: string })[];
  subjects: Subject[];
  notifications: Notification[];
  translators: Translator[];
  zones: Zone[];
  dateRange: DateRange;
  today: string;
};

/**
 * In-memory corpus shared by the whole client (the prototype's `window.STData`).
 * Filled once at startup from `/api/v1/bootstrap` (see CorpusService) and then read
 * synchronously everywhere — the corpus is read-only investigative data.
 */
export type Db = {
  apps: AppSource[];
  /** lookup by id; also resolves multi-app scopes such as "wm,tg" */
  appById: Record<string, AppSource>;
  people: Record<string, Person>;
  chats: Chat[];
  chatById: Record<string, Chat>;
  subjects: Subject[];
  subjectById: Record<string, Subject>;
  notifications: Notification[];
  translators: Translator[];
  zones: Zone[];
  dateRange: DateRange;
  today: string;
};
