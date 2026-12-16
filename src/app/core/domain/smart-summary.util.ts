import { range } from '@core/domain/array.util';
import { corpus } from '../data/corpus.db';
import { Chat } from '../types/corpus.types';
import { ATTACHMENT_LABELS, SMART_SUMMARY_AUTHOR } from '../consts/smart-summary.consts';
import { SmartSummary } from '../types/smart-summary.types';

/* smart summary: per-chat digest sentences, each grounded in source messages */
export const smartSummarySpan = (days: number) =>
  days === 1 ? 'היממה האחרונה' : days === 2 ? 'היומיים האחרונים' : days + ' הימים האחרונים';
export const smartSummaryAge = (date: string) =>
  date === 'היום' ? 0 : date === 'אתמול' ? 1 : /^יום /.test(date) ? 2 : 99;

/* fallback for the generated corpus: one sentence per short exchange */
function smartSummaryClean(text: string) {
  return (text || '')
    .replace(/[🌀-🫿☀-➿️]/gu, '')
    .replace(/^(בוקר טוב|ערב טוב|שלום|היי|אחי|חבר׳ה)[,!. ]*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function smartSummaryTopic(text: string) {
  const words = text.replace(/[?.!…]+$/, '').split(' ');
  return words.slice(0, 9).join(' ') + (words.length > 9 ? '…' : '');
}
function smartSummaryAuto(chat: Chat, dayIndex: number) {
  const chatDay = chat.days[dayIndex];
  const first = (id: string) => (((corpus.P[id] || {}) as any).name || '').split(' ')[0];
  const attachmentLabel = (attachment: any) => ATTACHMENT_LABELS[attachment.attach.kind] || 'קובץ';
  /* messages are summarised in chunks of 3; a chunk with no text and no attachment is skipped */
  return range(Math.ceil(chatDay.msgs.length / 3))
    .map((chunkIndex) => chunkIndex * 3)
    .flatMap((start) => {
      const chunk: any[] = chatDay.msgs.slice(start, start + 3);
      const lead = chunk.find((message) => smartSummaryClean(message.tr || message.text).length >= 8);
      const attachment = chunk.find((message) => message.attach);
      if (!lead && !attachment) {
        return [];
      }
      const refs = chunk.map((_, index) => dayIndex + '.' + (start + index));
      if (!lead) {
        return [{ r: refs, s: first(attachment.sender) + ' שיתף/ה ' + attachmentLabel(attachment) + '.' }];
      }
      const text = smartSummaryClean(lead.tr || lead.text),
        author = first(lead.sender);
      const reply = chunk.find((message) => message !== lead && message.sender !== lead.sender);
      const sentence = /\?\s*$/.test(text)
        ? author + ' ביקש/ה לברר: ' + smartSummaryTopic(text) + (reply ? '; ' + first(reply.sender) + ' השיב/ה' : '')
        : author + ' עדכן/ה — ' + smartSummaryTopic(text);
      return [{ r: refs, s: sentence + (attachment ? ' (צורף/ה ' + attachmentLabel(attachment) + ')' : '') + '.' }];
    });
}
export function smartSummaryBuild(chat: Chat, days: number): SmartSummary {
  const author = SMART_SUMMARY_AUTHOR[chat.id];
  const raw =
    author ||
    chat.days.flatMap((chatDay, index) => (smartSummaryAge(chatDay.date) < days ? smartSummaryAuto(chat, index) : []));
  const ids = new Set<string>(),
    people = new Set<string>();
  const sents = raw
    .map((entry) => {
      const messages = entry.r
        .map((ref) => {
          const [dayIndex, messageIndex] = ref.split('.').map(Number);
          const day = chat.days[dayIndex];
          return day && day.msgs[messageIndex] ? { m: day.msgs[messageIndex], date: day.date } : null;
        })
        .filter(Boolean) as { m: any; date: string }[];
      return { s: entry.s, msgs: messages };
    })
    .filter((entry) => entry.msgs.length && entry.msgs.some((message) => smartSummaryAge(message.date) < days));
  sents.forEach((sentence) =>
    sentence.msgs.forEach((message) => {
      ids.add(message.m.id);
      people.add(message.m.sender);
    }),
  );
  return {
    sents: sents.map((sentence) => ({ s: sentence.s, ids: sentence.msgs.map((message) => message.m.id) })),
    msgs: ids.size,
    ppl: people.size,
  };
}
export function smartSummaryNavigationOf(chat: Chat, sum: SmartSummary, days: number) {
  const items: { id: string; s: number }[] = [];
  sum.sents.forEach((sentence, index) => sentence.ids.forEach((id) => items.push({ id, s: index })));
  return { chatId: chat.id, title: chat.title, days, sents: sum.sents.map((sentence) => sentence.s), items };
}
