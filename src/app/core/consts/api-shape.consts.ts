import { FileKind, FileState } from '../types/chat.types';
import { AttachmentDto } from '../types/api.types';

/** Rooms read per request while a list loads page by page. */
export const CHATROOM_PAGE_SIZE = 500;

/** Messages per page in an open chat. */
export const MESSAGE_PAGE_SIZE = 50;

/** The media kind shown for each file extension (lower case, without the dot). */
export const EXTENSION_KINDS: Record<string, FileKind> = {
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  webp: 'image',
  heic: 'image',
  gif: 'gif',
  mp4: 'video',
  mov: 'video',
  opus: 'audio',
  ogg: 'audio',
  m4a: 'audio',
  wav: 'audio',
  aac: 'audio',
  mp3: 'music',
  pdf: 'pdf',
  doc: 'doc',
  docx: 'doc',
  xls: 'xls',
  xlsx: 'xls',
  csv: 'csv',
  ppt: 'ppt',
  pptx: 'ppt',
  txt: 'txt',
  log: 'txt',
  zip: 'zip',
  rar: 'zip',
};
export const UNKNOWN_EXTENSION_KIND: FileKind = 'doc';

export const FILE_STATES: Record<AttachmentDto['tziuah_status'], FileState> = {
  download: 'present',
  request: 'requestable',
  disable: 'unavailable',
  none: 'unavailable',
};

export const BYTES_PER_UNIT = 1024;
export const FILE_SIZE_UNITS = ['B', 'KB', 'MB', 'GB'];

/** Before the preview when the picked user sent the last message of a private chat. */
export const OWN_MESSAGE_PREFIX = 'את/ה: ';

export const WEEKDAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const WEEKDAY_PREFIX = 'יום ';
export const TODAY_LABEL = 'היום';
export const YESTERDAY_LABEL = 'אתמול';
export const DAYS_IN_WEEK = 7;
export const MILLISECONDS_PER_HOUR = 3_600_000;
export const MILLISECONDS_PER_DAY = 86_400_000;
