/* Domain models for the investigative corpus (read-only, served by /api/bootstrap). */

export type FileKind =
  | 'image' | 'video' | 'gif' | 'pdf' | 'audio' | 'doc' | 'xls' | 'csv' | 'ppt' | 'txt' | 'zip' | 'music';
export type FileState = 'present' | 'requestable' | 'unavailable';

export interface AppSource {
  id: string;
  name: string;
  letter: string;
  color: string;
  chats: number;
  multi?: boolean;
  ids?: string[];
}

export interface Person {
  id: string;
  name: string;
  phone?: string;
  letter?: string;
  color?: string;
  subject?: boolean;
  /** display name without the "(id)" decoration */
  baseName?: string;
  /* nickname layer (see NickService) */
  nick?: string | null;
  origName?: string;
  origBase?: string;
  [k: string]: any;
}

export interface Attachment {
  kind: FileKind;
  name: string;
  size?: string;
  state: FileState;
  dur?: string | null;
  voice?: boolean;
  caption?: string;
  pages?: number;
  [k: string]: any;
}

export interface Message {
  id: string;
  sender: string;
  dir: 'in' | 'out';
  t: string;
  text?: string;
  lang?: string;
  tr?: string;
  attach?: Attachment;
  reactions: any[];
  deleted?: boolean;
  sticker?: string;
  call?: any;
  poll?: any;
  loc?: any;
  contact?: any;
  link?: any;
  reply?: any;
  fwd?: any;
  vtText?: string;
  fc?: { text: string; [k: string]: any };
  stkText?: string;
  transcript?: string;
  [k: string]: any;
}

export interface ChatDay {
  date: string;
  iso: string;
  msgs: Message[];
}

export interface GalleryItem extends Attachment {
  id: string;
  msgId?: string;
  sender: string;
  time: string;
}

export interface Chat {
  id: string;
  appId: string;
  app: AppSource;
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
  days: ChatDay[];
  owner: string;
  preview: string;
  lastSender: Person;
  gallery: GalleryItem[];
  [k: string]: any;
}

export interface Subject extends Person {
  label: string;
  device: string;
  since: string;
  chatIds: string[];
  nChats: number;
  nMsgs: number;
  appIds: string[];
  unread: number;
  lastIso: string;
  lastTime: string;
}

export interface Notification {
  id: string;
  rule: string;
  hit: string;
  src: string;
  chatId: string;
  appId: string;
  sender: string;
  text: string;
  time: string;
  unread: boolean;
  targetMsg: string | null;
}

export interface Zone { id: string; label: string; city: string; utc: number; }
export interface DateRange { from: string | null; to: string | null; preset?: string; }
export interface TzSetting { mode: 'zone' | 'utc'; zone?: string; offset: number; }

export interface CorpusDto {
  apps: AppSource[];
  appNone: AppSource;
  people: Record<string, Person>;
  chats: (Omit<Chat, 'app' | 'lastSender'> & { lastSenderId: string })[];
  subjects: Subject[];
  notifications: Notification[];
  translators: { id: string; name: string }[];
  zones: Zone[];
  dateRange: DateRange;
  today: string;
}
