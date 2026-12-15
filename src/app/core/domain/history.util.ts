import { range } from '@core/domain/array.util';
import { signal } from '@angular/core';
import { HIST_FOREIGN, HIST_LINES_IN, HIST_LINES_OUT, HIST_MONTHS } from '../consts/history.consts';

/* synthetic chat history (infinite scroll upward) + the attachments currently loaded in the open chat */

/** attachments of the messages rendered in the open conversation (details pane gallery / viewer read it) */
export const loadedAtt = signal<{ chatId: string; items: any[] } | null>(null);
export function histDateLabel(daysAgo: number): string {
  const d = new Date(2026, 8, 15);
  d.setDate(d.getDate() - daysAgo);
  return `${d.getDate()} ב${HIST_MONTHS[d.getMonth()]}`;
}
export function chatLangOf(chat: any): string | null {
  const m = chat.days.flatMap((d: any) => d.msgs).find((x: any) => x.lang);
  return m ? m.lang : null;
}
export function buildHistory(chat: any, total: number): { m: any; day: string }[] {
  const me = chat.owner || 'noam';
  const others = chat.participants.filter((p: string) => p !== me);
  const lang = chatLangOf(chat);
  const foreignEvery = lang ? (chat.type === 'group' ? 4 : 2) : 0;
  const perDay = 14;
  const out: { m: any; day: string }[] = [];
  const extras: Record<number, any> = {};
  (chat.gallery || [])
    .filter((g: any) => !g.msgId || g._hist)
    .forEach((g: any, k: number) => {
      const i = 6 + k * 11;
      if (i < total) {
        extras[i] = g;
        g.msgId = `${chat.id}-h-${i}`;
        g._hist = true;
      }
    });
  range(total).forEach((i) => {
    // i = 0 is the newest history message
    const dayIdx = Math.floor(i / perDay) + 1;
    const inDay = i % perDay;
    const isOutgoing = i % 3 === 1;
    const hour = 21 - inDay;
    const min = (i * 7) % 60;
    const m: any = {
      id: `${chat.id}-h-${i}`,
      sender: isOutgoing ? me : others[i % Math.max(1, others.length)] || me,
      dir: isOutgoing ? 'out' : 'in',
      t: `${String(Math.max(8, hour)).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      text: isOutgoing ? HIST_LINES_OUT[i % HIST_LINES_OUT.length] : HIST_LINES_IN[i % HIST_LINES_IN.length],
    };
    if (!isOutgoing && foreignEvery && i % foreignEvery === 0) {
      const f = HIST_FOREIGN[lang][i % HIST_FOREIGN[lang].length];
      m.lang = lang;
      m.text = f.text;
      m.tr = f.tr;
    }
    if (i % 17 === 5) {
      m.attach = {
        kind: 'pdf',
        name: `סיכום_${dayIdx}.pdf`,
        size: '180 KB',
        state: ['present', 'requestable', 'present', 'unavailable', 'present'][Math.floor(i / 17) % 5],
      };
    }
    const ex = extras[i];
    if (ex) {
      const { id: _gid, msgId: _mid, _hist, time: _t, sender: _s, ...att } = ex;
      m.attach = { ...att, _extra: true };
      if (ex.sender) {
        m.sender = ex.sender;
        m.dir = ex.sender === me ? 'out' : 'in';
      }
    }
    out.push({ m, day: histDateLabel(dayIdx) });
  });
  return out.reverse();
}

// synthetic older messages when expanding the range
export function makeOlderDay(chat: any, i: number) {
  const me = chat.owner || 'noam';
  const others = chat.participants.filter((p: string) => p !== me);
  const s1 = others[i % others.length] || me;
  return {
    date: histDateLabel(28 + i * 30),
    msgs: [
      {
        id: `${chat.id}-old-${i}-1`,
        sender: s1,
        dir: 'in',
        t: '13:0' + i,
        text: 'שלחתי לך את הפרטים שביקשת, תעבור כשתספיק.',
      },
      { id: `${chat.id}-old-${i}-2`, sender: me, dir: 'out', t: '13:1' + i, text: 'קיבלתי, תודה. נמשיך מכאן.' },
    ],
  };
}
