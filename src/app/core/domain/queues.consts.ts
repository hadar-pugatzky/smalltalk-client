import { Queue } from '../types/saved-searches.types';

export const Q_COLORS = ['#2a9d8f', '#d58a3a', '#a35bd5', '#5b7bd5', '#8a8f3a', '#c75b8a', '#3a8fb5'];

export const SEED_QUEUES: Queue[] = [
  {
    id: 'q1',
    searchId: 's1',
    name: 'משלוחים ומספרי מעקב',
    col: Q_COLORS[0],
    mine: true,
    active: true,
    words: ['משלוח', 'מעקב', 'tracking', 'الشحنة', 'التتبع', 'packing'],
  },
  {
    id: 'q2',
    searchId: 's2',
    name: 'תשלומים במזומן',
    col: Q_COLORS[1],
    mine: true,
    active: true,
    words: ['מזומן', 'כסף', 'הועבר', 'תשלום', 'העברתי'],
  },
  {
    id: 'q3',
    searchId: 's3',
    name: 'חלקי חילוף — מקור רוסי',
    col: Q_COLORS[2],
    mine: true,
    active: true,
    words: ['детали', 'запчасти', 'доставк', 'склад', 'груз'],
  },
  {
    id: 'q4',
    searchId: 'ts1',
    name: 'העברות בנקאיות מחו״ל',
    col: Q_COLORS[3],
    owner: 'a_ro',
    active: true,
    words: ['wire transfer', 'בחו״ל', 'iban', 'تحويل', 'حوالة', 'swift'],
  },
  {
    id: 'q5',
    searchId: 'ts2',
    name: 'גיוס בקבוצות טלגרם',
    col: Q_COLORS[4],
    owner: 'a_ta',
    active: true,
    words: ['הצטרפו'],
  },
];
