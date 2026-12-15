import { range } from '@core/domain/array.util';
import { D } from '../data/corpus.db';
import { Chat } from '../types/corpus.types';
import { ATT_L, SS_AUTH } from '../consts/smart-summary.consts';
import { SsSummary } from '../types/smart-summary.types';

/* smart summary: per-chat digest sentences, each grounded in source messages */
export const ssSpan = (n: number) => (n === 1 ? 'היממה האחרונה' : n === 2 ? 'היומיים האחרונים' : n + ' הימים האחרונים');
export const ssAge = (date: string) => (date === 'היום' ? 0 : date === 'אתמול' ? 1 : /^יום /.test(date) ? 2 : 99);

/* fallback for the generated corpus: one sentence per short exchange */
function ssClean(s: string) {
  return (s || '')
    .replace(/[🌀-🫿☀-➿️]/gu, '')
    .replace(/^(בוקר טוב|ערב טוב|שלום|היי|אחי|חבר׳ה)[,!. ]*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function ssTopic(t: string) {
  const w = t.replace(/[?.!…]+$/, '').split(' ');
  return w.slice(0, 9).join(' ') + (w.length > 9 ? '…' : '');
}
function ssAuto(chat: Chat, dayIdx: number) {
  const d = chat.days[dayIdx];
  const first = (id: string) => (((D.P[id] || {}) as any).name || '').split(' ')[0];
  const attL = (att: any) => ATT_L[att.attach.kind] || 'קובץ';
  /* messages are summarised in chunks of 3; a chunk with no text and no attachment is skipped */
  return range(Math.ceil(d.msgs.length / 3))
    .map((c) => c * 3)
    .flatMap((i) => {
      const chunk: any[] = d.msgs.slice(i, i + 3);
      const lead = chunk.find((m) => ssClean(m.tr || m.text).length >= 8);
      const att = chunk.find((m) => m.attach);
      if (!lead && !att) {
        return [];
      }
      const r = chunk.map((_, k) => dayIdx + '.' + (i + k));
      if (!lead) {
        return [{ r, s: first(att.sender) + ' שיתף/ה ' + attL(att) + '.' }];
      }
      const t = ssClean(lead.tr || lead.text),
        A = first(lead.sender);
      const reply = chunk.find((m) => m !== lead && m.sender !== lead.sender);
      const s = /\?\s*$/.test(t)
        ? A + ' ביקש/ה לברר: ' + ssTopic(t) + (reply ? '; ' + first(reply.sender) + ' השיב/ה' : '')
        : A + ' עדכן/ה — ' + ssTopic(t);
      return [{ r, s: s + (att ? ' (צורף/ה ' + attL(att) + ')' : '') + '.' }];
    });
}
export function ssBuild(chat: Chat, n: number): SsSummary {
  const auth = SS_AUTH[chat.id];
  const raw = auth || chat.days.flatMap((d, i) => (ssAge(d.date) < n ? ssAuto(chat, i) : []));
  const ids = new Set<string>(),
    ppl = new Set<string>();
  const sents = raw
    .map((x) => {
      const msgs = x.r
        .map((k) => {
          const [di, mi] = k.split('.').map(Number);
          const day = chat.days[di];
          return day && day.msgs[mi] ? { m: day.msgs[mi], date: day.date } : null;
        })
        .filter(Boolean) as { m: any; date: string }[];
      return { s: x.s, msgs };
    })
    .filter((x) => x.msgs.length && x.msgs.some((o) => ssAge(o.date) < n));
  sents.forEach((x) =>
    x.msgs.forEach((o) => {
      ids.add(o.m.id);
      ppl.add(o.m.sender);
    }),
  );
  return { sents: sents.map((x) => ({ s: x.s, ids: x.msgs.map((o) => o.m.id) })), msgs: ids.size, ppl: ppl.size };
}
export function ssNavOf(chat: Chat, sum: SsSummary, days: number) {
  const items: { id: string; s: number }[] = [];
  sum.sents.forEach((x, si) => x.ids.forEach((id) => items.push({ id, s: si })));
  return { chatId: chat.id, title: chat.title, days, sents: sum.sents.map((x) => x.s), items };
}
