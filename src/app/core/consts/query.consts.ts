export const FIELDS: Record<string, { label: string; icon: string; ops: string[] }> = {
  content: { label: 'תוכן ההודעה', icon: 'msgmatch', ops: ['all', 'any', 'none', 'phrase'] },
  sender: { label: 'שולח', icon: 'users', ops: ['isOneOf', 'isNot'] },
  chat: { label: 'צ׳אט / קבוצה', icon: 'panel', ops: ['isOneOf', 'isNot'] },
  attachment: { label: 'קובץ מצורף', icon: 'file', ops: ['hasAny', 'hasNone', 'kindIs'] },
};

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
  { label: string; tok: string; icon: string; hint: string; a: string[] }
> = {
  text: {
    label: 'הודעה',
    tok: 'הודעה',
    icon: 'msgmatch',
    hint: 'בטקסט ההודעה בלבד',
    a: ['הודעה', 'טקסט', 'text', 'msg'],
  },
  fc: {
    label: 'קובץ / תמלול',
    tok: 'קובץ',
    icon: 'file',
    hint: 'בתוכן קבצים ובתמלולי הקלטות',
    a: ['קובץ', 'תוכן_קובץ', 'file', 'fc', 'תמלול', 'הקלטה', 'transcript', 'vt'],
  },
  sender: { label: 'שולח', tok: 'שולח', icon: 'users', hint: 'בשם השולח', a: ['שולח', 'מאת', 'sender', 'from'] },
  chat: {
    label: 'צ׳אט',
    tok: 'צ׳אט',
    icon: 'panel',
    hint: 'בשם הצ׳אט / הקבוצה',
    a: ['צאט', 'צ׳אט', "צ'אט", 'קבוצה', 'chat'],
  },
  fname: {
    label: 'שם קובץ',
    tok: 'שם_קובץ',
    icon: 'file',
    hint: 'בשם הקובץ המצורף',
    a: ['שם_קובץ', 'filename', 'fname'],
  },
  kind: { label: 'סוג', tok: 'סוג', icon: 'image', hint: 'סוג הקובץ — pdf, תמונה, וידאו…', a: ['סוג', 'type', 'kind'] },
};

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
