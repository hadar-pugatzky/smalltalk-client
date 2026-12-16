import { AttachmentKind } from '../types/facets.types';

export const WEEKDAY_INDEX: Record<string, number> = {
  'יום ראשון': 0,
  'יום שני': 1,
  'יום שלישי': 2,
  'יום רביעי': 3,
  'יום חמישי': 4,
  'יום שישי': 5,
  'יום שבת': 6,
};

export const ATTACHMENT_KINDS: AttachmentKind[] = [
  { id: 'image', label: 'תמונה', icon: 'image' },
  { id: 'video', label: 'וידאו', icon: 'video' },
  { id: 'pdf', label: 'מסמך', icon: 'pdf' },
  { id: 'audio', label: 'הקלטה', icon: 'mic' },
  { id: 'gif', label: 'GIF', icon: 'image' },
  { id: 'doc', label: 'Word', icon: 'doc' },
  { id: 'xls', label: 'גיליון', icon: 'sheet' },
  { id: 'csv', label: 'CSV', icon: 'sheet' },
  { id: 'ppt', label: 'מצגת', icon: 'slides' },
  { id: 'txt', label: 'טקסט', icon: 'txt' },
  { id: 'zip', label: 'ארכיון', icon: 'zip' },
  { id: 'music', label: 'מוזיקה', icon: 'music' },
  { id: 'none', label: 'בלי קובץ', icon: 'msgmatch' },
];

export const COMPLEX_SEARCH_SORTS = [
  { id: 'hits', label: 'הכי הרבה התאמות' },
  { id: 'recent', label: 'התאמה אחרונה' },
];
