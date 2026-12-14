import { signal } from '@angular/core';
import { TZ } from '../data/db';
import { Chat } from '../models/corpus.models';

/**
 * "נקרא ע״י" — read receipts by analysts.
 * Deterministic per-message read records + live overrides for my own state.
 */
export interface Analyst { id: string; name: string; role: string; me?: boolean; letter?: string; color?: string; }
export type ReadState = 'none' | 'me' | 'others';

const AVC = ['#0a8d6e', '#5b8def', '#d9778b', '#e0a458', '#9b6cd6', '#3fb6c9', '#e06b5e'];
const ANALYSTS: Analyst[] = [
  { id: 'me', name: 'איתי שרון', role: 'אנליסט ראשי', me: true },
  { id: 'a_mi', name: 'מיכל אדרי', role: 'חוקרת' },
  { id: 'a_ro', name: 'רון שגב', role: 'אנליסט' },
  { id: 'a_ta', name: 'תמר בן-חיים', role: 'ראש צוות' },
  { id: 'a_of', name: 'עופר דגן', role: 'אנליסט' },
  { id: 'a_li', name: 'ליאת פרץ', role: 'בקרת איכות' },
];
ANALYSTS.forEach((a, i) => { a.letter = a.name.trim()[0]; a.color = AVC[i % AVC.length]; });
const byId: Record<string, Analyst> = Object.fromEntries(ANALYSTS.map(a => [a.id, a]));

function h32(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* an analyst "follows" ~a third of the chats; followers read almost everything */
const follows = (chatId: string, aid: string) => h32('f|' + chatId + '|' + aid) % 3 === 0;
function didRead(chatId: string, msgId: string, aid: string): boolean {
  const h = h32(msgId + '|' + aid);
  return follows(chatId, aid) ? (h % 7 !== 0) : (h % 13 === 0);
}

const overrides: Record<string, boolean> = {};
const listeners = new Set<() => void>();
const emit = () => { Reads.version.update(v => v + 1); listeners.forEach(f => f()); };
/* minutes after the message that the read happened */
const offsetFor = (msgId: string, aid: string) => 2 + (h32('o|' + msgId + '|' + aid) % 420);

function forMsg(chatId: string, msgId: string): { id: string; off: number }[] {
  const out: { id: string; off: number }[] = [];
  ANALYSTS.forEach(a => {
    const on = a.me && msgId in overrides ? overrides[msgId] : didRead(chatId, msgId, a.id);
    if (on) out.push({ id: a.id, off: offsetFor(msgId, a.id) });
  });
  return out.sort((x, y) => x.off - y.off);
}
const msgState = (chatId: string, msgId: string): ReadState => {
  const l = forMsg(chatId, msgId);
  return !l.length ? 'none' : (l.some(r => r.id === 'me') ? 'me' : 'others');
};
function chatMsgIds(chat: Chat): string[] { const ids: string[] = []; chat.days.forEach(d => d.msgs.forEach(m => ids.push(m.id))); return ids; }
/* analysts who read EVERY message of the chat inside the selected date range */
function chatReaders(chat: Chat): string[] {
  const ids = chatMsgIds(chat);
  if (!ids.length) return [];
  return ANALYSTS.filter(a => ids.every(id => (a.me && id in overrides) ? overrides[id] : didRead(chat.id, id, a.id))).map(a => a.id);
}
const chatState = (chat: Chat): ReadState => { const r = chatReaders(chat); return !r.length ? 'none' : (r.includes('me') ? 'me' : 'others'); };
function toggleMine(chatId: string, msgId: string): boolean {
  const cur = msgId in overrides ? overrides[msgId] : didRead(chatId, msgId, 'me');
  overrides[msgId] = !cur; emit();
  return !cur;
}
/* auto-read on view: only if I haven't read it and haven't manually set its state */
function markSeen(chatId: string, msgId: string): void {
  if (msgId in overrides || didRead(chatId, msgId, 'me')) return;
  overrides[msgId] = true; emit();
}
function markChat(chat: Chat, on: boolean): void { chatMsgIds(chat).forEach(id => { overrides[id] = on; }); emit(); }
/* read clock time = message time + offset */
function readTime(msgTime: string, off: number): { time: string; next: boolean } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(msgTime || '').trim());
  if (!m) return { time: msgTime, next: false };
  const total = (+m[1]) * 60 + (+m[2]) + off;
  const next = total >= 1440;
  const t = total % 1440;
  const s = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  return { time: TZ(s), next };
}

export const Reads = {
  version: signal(0),
  ANALYSTS, byId, forMsg, msgState, chatReaders, chatState, chatMsgIds, toggleMine, markSeen, markChat, readTime,
  sub(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); },
};
