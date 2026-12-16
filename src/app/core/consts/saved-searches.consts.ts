import { Alert, Queue } from '../types/saved-searches.types';

export const CHANNELS: Record<string, { label: string; icon: string }> = {
  app: { label: 'במערכת', icon: 'bell' },
  mail: { label: 'דוא״ל', icon: 'mail' },
  sms: { label: 'SMS', icon: 'msgmatch' },
  hook: { label: 'Webhook', icon: 'link' },
};

export const SEED_ALERTS: Alert[] = [
  {
    id: 'a1',
    name: 'אזכור מזומן — זמן אמת',
    searchId: 's2',
    channels: ['app', 'mail'],
    active: true,
    lastTriggered: '09:12',
    hitsLast24Hours: 7,
  },
  {
    id: 'a2',
    name: 'עומס משלוחים',
    searchId: 's1',
    channels: ['app'],
    active: true,
    lastTriggered: '21:40',
    hitsLast24Hours: 2,
  },
  {
    id: 'a3',
    name: 'קבצים חדשים מספקים',
    searchId: 's4',
    channels: ['mail', 'hook'],
    active: false,
    lastTriggered: '—',
    hitsLast24Hours: 0,
  },
  {
    id: 'a4',
    name: 'העברה מחו״ל — התרעה מידית',
    searchId: 'ts1',
    channels: ['app', 'sms'],
    active: true,
    lastTriggered: '07:41',
    hitsLast24Hours: 4,
  },
];

export const SEED_TRIGGERS = [
  {
    id: 't1',
    alertId: 'a1',
    chatId: 'c_ali',
    sender: 'ali',
    time: '09:12',
    text: 'המשלוח בדרך כעת. מספר המעקב בתמונה.',
  },
  {
    id: 't2',
    alertId: 'a1',
    chatId: 'c_build',
    sender: 'avi',
    time: '08:05',
    text: 'שילמנו במזומן לספק הברזל, קבלה מצורפת.',
  },
  {
    id: 't3',
    alertId: 'a2',
    chatId: 'c_dmitri',
    sender: 'dmitri',
    time: '21:40',
    text: 'Отправка завтра утром, 4 коробки.',
  },
  {
    id: 't4',
    alertId: 'a1',
    chatId: 'c_family',
    sender: 'dana',
    time: '19:22',
    text: 'העברתי את הכסף לחשבון של המורה.',
  },
  { id: 't5', alertId: 'a2', chatId: 'c_ali', sender: 'ali', time: '17:03', text: 'משלוח נוסף יוצא ביום ראשון.' },
];

export const QUEUE_COLORS = ['#2a9d8f', '#d58a3a', '#a35bd5', '#5b7bd5', '#8a8f3a', '#c75b8a', '#3a8fb5'];

export const SEED_QUEUES: Queue[] = [
  {
    id: 'q1',
    searchId: 's1',
    name: 'משלוחים ומספרי מעקב',
    color: QUEUE_COLORS[0],
    mine: true,
    active: true,
    words: ['משלוח', 'מעקב', 'tracking', 'الشحنة', 'التتبع', 'packing'],
  },
  {
    id: 'q2',
    searchId: 's2',
    name: 'תשלומים במזומן',
    color: QUEUE_COLORS[1],
    mine: true,
    active: true,
    words: ['מזומן', 'כסף', 'הועבר', 'תשלום', 'העברתי'],
  },
  {
    id: 'q3',
    searchId: 's3',
    name: 'חלקי חילוף — מקור רוסי',
    color: QUEUE_COLORS[2],
    mine: true,
    active: true,
    words: ['детали', 'запчасти', 'доставк', 'склад', 'груз'],
  },
  {
    id: 'q4',
    searchId: 'ts1',
    name: 'העברות בנקאיות מחו״ל',
    color: QUEUE_COLORS[3],
    owner: 'a_ro',
    active: true,
    words: ['wire transfer', 'בחו״ל', 'iban', 'تحويل', 'حوالة', 'swift'],
  },
  {
    id: 'q5',
    searchId: 'ts2',
    name: 'גיוס בקבוצות טלגרם',
    color: QUEUE_COLORS[4],
    owner: 'a_ta',
    active: true,
    words: ['הצטרפו'],
  },
];

/** The prototype's app keys, used by the seed saved searches, by the name of the app they stand for. */
export const PROTOTYPE_APP_NAMES: Record<string, string> = {
  wm: 'WhatMesh',
  tg: 'TeleNet',
  sg: 'SignalX',
  mz: 'Mezzo',
  vc: 'Vextra',
  lx: 'Lynx',
  kc: 'KiteChat',
  pl: 'Parley',
};
