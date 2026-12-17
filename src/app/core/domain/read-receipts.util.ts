import { range } from '@core/domain/array.util';
import { signal } from '@angular/core';
import { TIME_ZONE } from './time-zone.util';
import { Chat, ChatDay, ChatSummary } from '../types/chat.types';
import { Analyst, ReadState } from '../types/read-receipts.types';
import { ANALYSTS, AVATAR_COLORS } from '../consts/read-receipts.consts';

/**
 * "נקרא ע״י" — read receipts by analysts.
 * Deterministic per-message read records + live overrides for my own state.
 */
ANALYSTS.forEach((analyst, index) => {
  analyst.letter = analyst.name.trim()[0];
  analyst.color = AVATAR_COLORS[index % AVATAR_COLORS.length];
});
const byId: Record<string, Analyst> = Object.fromEntries(ANALYSTS.map((analyst) => [analyst.id, analyst]));

function hash32(text: string): number {
  return (
    range(text.length).reduce((hash, index) => Math.imul(hash ^ text.charCodeAt(index), 16777619), 2166136261) >>> 0
  );
}

/* an analyst "follows" ~a third of the chats; followers read almost everything */
const follows = (chatId: string, analystId: string) => hash32('f|' + chatId + '|' + analystId) % 3 === 0;
function didRead(chatId: string, messageId: string, analystId: string): boolean {
  const hash = hash32(messageId + '|' + analystId);
  return follows(chatId, analystId) ? hash % 7 !== 0 : hash % 13 === 0;
}

const overrides: Record<string, boolean> = {};
const listeners = new Set<() => void>();
const emit = () => {
  Reads.version.update((version) => version + 1);
  listeners.forEach((listener) => listener());
};
/* minutes after the message that the read happened */
const offsetFor = (messageId: string, analystId: string) => 2 + (hash32('o|' + messageId + '|' + analystId) % 420);

function forMessage(chatId: string, messageId: string): { id: string; off: number }[] {
  const out: { id: string; off: number }[] = [];
  ANALYSTS.forEach((analyst) => {
    const isOn = analyst.me && messageId in overrides ? overrides[messageId] : didRead(chatId, messageId, analyst.id);
    if (isOn) {
      out.push({ id: analyst.id, off: offsetFor(messageId, analyst.id) });
    }
  });
  return out.sort((first, second) => first.off - second.off);
}
const messageState = (chatId: string, messageId: string): ReadState => {
  const readers = forMessage(chatId, messageId);
  return !readers.length ? 'none' : readers.some((reader) => reader.id === 'me') ? 'me' : 'others';
};
/** The ids of the chat's loaded messages; a chat from a list or a search has none loaded. */
function chatMessageIds(chat: ChatSummary): string[] {
  const ids: string[] = [];
  ((chat.days ?? []) as ChatDay[]).forEach((chatDay) => chatDay.msgs.forEach((message) => ids.push(message.id)));
  return ids;
}
/* analysts who read EVERY message of the chat inside the selected date range */
function chatReaders(chat: ChatSummary): string[] {
  const ids = chatMessageIds(chat);
  if (!ids.length) {
    return [];
  }
  return ANALYSTS.filter((analyst) =>
    ids.every((id) => (analyst.me && id in overrides ? overrides[id] : didRead(chat.id, id, analyst.id))),
  ).map((analyst) => analyst.id);
}
const chatState = (chat: ChatSummary): ReadState => {
  const readers = chatReaders(chat);
  return !readers.length ? 'none' : readers.includes('me') ? 'me' : 'others';
};
function toggleMine(chatId: string, messageId: string): boolean {
  const isCurrent = messageId in overrides ? overrides[messageId] : didRead(chatId, messageId, 'me');
  overrides[messageId] = !isCurrent;
  emit();
  return !isCurrent;
}
/* auto-read on view: only if I haven't read it and haven't manually set its state */
function markSeen(chatId: string, messageId: string): void {
  if (messageId in overrides || didRead(chatId, messageId, 'me')) {
    return;
  }
  overrides[messageId] = true;
  emit();
}
function markChat(chat: Chat, on: boolean): void {
  chatMessageIds(chat).forEach((id) => {
    overrides[id] = on;
  });
  emit();
}
/* read clock time = message time + offset */
function readTime(messageTime: string, off: number): { time: string; next: boolean } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(messageTime || '').trim());
  if (!match) {
    return { time: messageTime, next: false };
  }
  const total = +match[1] * 60 + +match[2] + off;
  const isNext = total >= 1440;
  const minutes = total % 1440;
  const clock = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
  return { time: TIME_ZONE(clock), next: isNext };
}

export const Reads = {
  version: signal(0),
  ANALYSTS,
  byId,
  forMessage: forMessage,
  messageState: messageState,
  chatReaders,
  chatState,
  chatMessageIds: chatMessageIds,
  toggleMine,
  markSeen,
  markChat,
  readTime,
  subscribe(callback: () => void) {
    listeners.add(callback);
    return () => listeners.delete(callback);
  },
};
