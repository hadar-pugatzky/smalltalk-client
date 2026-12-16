import { range } from '@core/domain/array.util';
import { signal } from '@angular/core';
import { HISTORY_FOREIGN, HISTORY_LINES_IN, HISTORY_LINES_OUT, HISTORY_MONTHS } from '../consts/history.consts';

/* synthetic chat history (infinite scroll upward) + the attachments currently loaded in the open chat */

/** attachments of the messages rendered in the open conversation (details pane gallery / viewer read it) */
export const loadedAttachment = signal<{ chatId: string; items: any[] } | null>(null);
export function historyDateLabel(daysAgo: number): string {
  const date = new Date(2026, 8, 15);
  date.setDate(date.getDate() - daysAgo);
  return `${date.getDate()} ב${HISTORY_MONTHS[date.getMonth()]}`;
}
export function chatLangOf(chat: any): string | null {
  const sample = chat.days.flatMap((day: any) => day.msgs).find((message: any) => message.language);
  return sample ? sample.language : null;
}
export function buildHistory(chat: any, total: number): { message: any; day: string }[] {
  const me = chat.owner || 'noam';
  const others = chat.participants.filter((participant: string) => participant !== me);
  const lang = chatLangOf(chat);
  const foreignEvery = lang ? (chat.type === 'group' ? 4 : 2) : 0;
  const perDay = 14;
  const out: { message: any; day: string }[] = [];
  const extras: Record<number, any> = {};
  (chat.gallery || [])
    .filter((item: any) => !item.msgId || item._hist)
    .forEach((item: any, index: number) => {
      const position = 6 + index * 11;
      if (position < total) {
        extras[position] = item;
        item.msgId = `${chat.id}-h-${position}`;
        item._hist = true;
      }
    });
  range(total).forEach((index) => {
    // i = 0 is the newest history message
    const dayIndex = Math.floor(index / perDay) + 1;
    const inDay = index % perDay;
    const isOutgoing = index % 3 === 1;
    const hour = 21 - inDay;
    const min = (index * 7) % 60;
    const message: any = {
      id: `${chat.id}-h-${index}`,
      sender: isOutgoing ? me : others[index % Math.max(1, others.length)] || me,
      dir: isOutgoing ? 'out' : 'in',
      t: `${String(Math.max(8, hour)).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      text: isOutgoing
        ? HISTORY_LINES_OUT[index % HISTORY_LINES_OUT.length]
        : HISTORY_LINES_IN[index % HISTORY_LINES_IN.length],
    };
    if (!isOutgoing && foreignEvery && index % foreignEvery === 0) {
      const foreign = HISTORY_FOREIGN[lang][index % HISTORY_FOREIGN[lang].length];
      message.language = lang;
      message.text = foreign.text;
      message.translation = foreign.translation;
    }
    if (index % 17 === 5) {
      message.attach = {
        kind: 'pdf',
        name: `סיכום_${dayIndex}.pdf`,
        size: '180 KB',
        state: ['present', 'requestable', 'present', 'unavailable', 'present'][Math.floor(index / 17) % 5],
      };
    }
    const extra = extras[index];
    if (extra) {
      const { id: _groupId, msgId: _messageId, _hist: _history, time: _time, sender: _sender, ...attachment } = extra;
      message.attach = { ...attachment, _extra: true };
      if (extra.sender) {
        message.sender = extra.sender;
        message.dir = extra.sender === me ? 'out' : 'in';
      }
    }
    out.push({ message, day: historyDateLabel(dayIndex) });
  });
  return out.reverse();
}

// synthetic older messages when expanding the range
export function makeOlderDay(chat: any, index: number) {
  const me = chat.owner || 'noam';
  const others = chat.participants.filter((participant: string) => participant !== me);
  const sender = others[index % others.length] || me;
  return {
    date: historyDateLabel(28 + index * 30),
    msgs: [
      {
        id: `${chat.id}-old-${index}-1`,
        sender: sender,
        dir: 'in',
        t: '13:0' + index,
        text: 'שלחתי לך את הפרטים שביקשת, תעבור כשתספיק.',
      },
      { id: `${chat.id}-old-${index}-2`, sender: me, dir: 'out', t: '13:1' + index, text: 'קיבלתי, תודה. נמשיך מכאן.' },
    ],
  };
}
