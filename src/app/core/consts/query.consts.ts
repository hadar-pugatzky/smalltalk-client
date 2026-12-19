import { isFileContentEnabled, isVoiceTranscriptEnabled } from './file-content.consts';

export const FIELDS: Record<string, { label: string; icon: string; operators: string[] }> = {
  content: { label: 'תוכן ההודעה', icon: 'msgmatch', operators: ['all', 'any', 'none', 'phrase'] },
  sender: { label: 'שולח', icon: 'users', operators: ['isOneOf', 'isNot'] },
  chat: { label: 'צ׳אט / קבוצה', icon: 'panel', operators: ['isOneOf', 'isNot'] },
  attachment: { label: 'קובץ מצורף', icon: 'file', operators: ['hasAny', 'hasNone', 'kindIs'] },
};

/** The fields the server can search; the builder offers only these. */
export const SEARCHABLE_FIELDS = ['content', 'sender', 'chat'];

export const OPERATORS: Record<string, string> = {
  all: 'מכיל את כל המילים',
  any: 'מכיל לפחות אחת',
  none: 'לא מכיל אף אחת',
  phrase: 'ביטוי מדויק',
  isOneOf: 'הוא אחד מ־',
  isNot: 'אינו',
  hasAny: 'קיים קובץ',
  hasNone: 'ללא קובץ',
  kindIs: 'סוג הקובץ הוא',
  after: 'אחרי',
  before: 'לפני',
  between: 'בין',
};

export const OPERATOR_TONE: Record<string, string> = {
  all: 'must',
  phrase: 'must',
  any: 'opt',
  none: 'not',
  isOneOf: 'must',
  isNot: 'not',
  hasAny: 'must',
  hasNone: 'not',
  kindIs: 'must',
  after: 'must',
  before: 'must',
  between: 'must',
};

export const KINDS: Record<string, string> = {
  image: 'תמונה',
  video: 'וידאו',
  gif: 'GIF',
  pdf: 'PDF',
  doc: 'מסמך Word',
  xls: 'גיליון',
  csv: 'CSV',
  ppt: 'מצגת',
  txt: 'טקסט',
  zip: 'ארכיון',
  audio: 'הקלטה',
  music: 'מוזיקה',
};

export const LANGUAGES: Record<string, string> = { he: 'עברית', ar: 'ערבית', en: 'אנגלית', ru: 'רוסית' };

/* ---------- natural-language boolean parsing (“משלוח או סופר”) ---------- */
export const NATURAL_LANGUAGE_OR = ['או', 'or'];

export const NATURAL_LANGUAGE_AND = ['וגם', 'and'];

export const NATURAL_LANGUAGE_NOT = ['בלי', 'לא', 'ולא', 'not'];

export const NATURAL_LANGUAGE_LABEL: Record<string, string> = { or: 'או', and: 'וגם', not: 'בלי' };

/* שדה:ערך — explicit field scoping in the free-text box (_ in the value = space) */
export const NATURAL_LANGUAGE_FIELDS: Record<
  string,
  { label: string; token: string; icon: string; hint: string; aliases: string[] }
> = {
  text: {
    label: 'הודעה',
    token: 'הודעה',
    icon: 'msgmatch',
    hint: 'בטקסט ההודעה בלבד',
    aliases: ['הודעה', 'טקסט', 'text', 'msg'],
  },
  fileContent: {
    label: 'קובץ / תמלול',
    token: 'קובץ',
    icon: 'file',
    hint: 'בתוכן קבצים ובתמלולי הקלטות',
    aliases: ['קובץ', 'תוכן_קובץ', 'file', 'fc', 'תמלול', 'הקלטה', 'transcript', 'vt'],
  },
  sender: {
    label: 'שולח',
    token: 'שולח',
    icon: 'users',
    hint: 'בשם השולח',
    aliases: ['שולח', 'מאת', 'sender', 'from'],
  },
  chat: {
    label: 'צ׳אט',
    token: 'צ׳אט',
    icon: 'panel',
    hint: 'בשם הצ׳אט / הקבוצה',
    aliases: ['צאט', 'צ׳אט', "צ'אט", 'קבוצה', 'chat'],
  },
  fileName: {
    label: 'שם קובץ',
    token: 'שם_קובץ',
    icon: 'file',
    hint: 'בשם הקובץ המצורף',
    aliases: ['שם_קובץ', 'filename', 'fname'],
  },
  kind: {
    label: 'סוג',
    token: 'סוג',
    icon: 'image',
    hint: 'סוג הקובץ — pdf, תמונה, וידאו…',
    aliases: ['סוג', 'type', 'kind'],
  },
};

/** The fields the search box offers and reads. Inside files / transcripts is hidden while the data has neither. */
export const ENABLED_NATURAL_LANGUAGE_FIELDS: string[] = Object.keys(NATURAL_LANGUAGE_FIELDS).filter(
  (field) => field !== 'fileContent' || isFileContentEnabled || isVoiceTranscriptEnabled,
);

/* where a chat-list search hit landed — plain text gets no badge; anything else is labelled */
export const MESSAGE_MATCH_ATTACHMENT: Record<string, string[]> = {
  audio: ['music', 'שם קובץ שמע'],
  image: ['image', 'שם תמונה'],
  video: ['video', 'שם וידאו'],
  pdf: ['pdf', 'שם קובץ'],
  doc: ['doc', 'שם קובץ'],
  sheet: ['sheet', 'שם קובץ'],
  slides: ['slides', 'שם קובץ'],
};
