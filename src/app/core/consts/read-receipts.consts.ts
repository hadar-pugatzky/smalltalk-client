import { Analyst } from '../types/read-receipts.types';

export const AVATAR_COLORS = ['#0a8d6e', '#5b8def', '#d9778b', '#e0a458', '#9b6cd6', '#3fb6c9', '#e06b5e'];

export const ANALYSTS: Analyst[] = [
  { id: 'me', name: 'איתי שרון', role: 'אנליסט ראשי', me: true },
  { id: 'a_mi', name: 'מיכל אדרי', role: 'חוקרת' },
  { id: 'a_ro', name: 'רון שגב', role: 'אנליסט' },
  { id: 'a_ta', name: 'תמר בן-חיים', role: 'ראש צוות' },
  { id: 'a_of', name: 'עופר דגן', role: 'אנליסט' },
  { id: 'a_li', name: 'ליאת פרץ', role: 'בקרת איכות' },
];
