import { range } from '@core/domain/array.util';
import { Chat, ChatSummary, Person } from '../types/chat.types';
import { ATTACHMENT_LABELS, SMART_SUMMARY_AUTHOR } from '../consts/smart-summary.consts';
import { SmartSummary } from '../types/smart-summary.types';
import { SmartSummaryNavigationItem, SmartSummaryNavigationSource } from '../types/app.types';

/* smart summary: per-chat digest sentences, each grounded in source messages */
export const smartSummarySpan = (days: number) =>
  days === 1 ? 'היממה האחרונה' : days === 2 ? 'היומיים האחרונים' : days + ' הימים האחרונים';
export const smartSummaryAge = (date: string) =>
  date === 'היום' ? 0 : date === 'אתמול' ? 1 : /^יום /.test(date) ? 2 : 99;

/* one sentence per short exchange */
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
function smartSummaryAuto(chat: Pick<Chat, 'days'>, dayIndex: number, peopleById: Record<string, Person>) {
  const chatDay = chat.days[dayIndex];
  const first = (id: string) => (peopleById[id]?.name || '').split(' ')[0];
  const attachmentLabel = (attachment: any) => ATTACHMENT_LABELS[attachment.attach.kind] || 'קובץ';
  /* messages are summarised in chunks of 3; a chunk with no text and no attachment is skipped */
  return range(Math.ceil(chatDay.msgs.length / 3))
    .map((chunkIndex) => chunkIndex * 3)
    .flatMap((start) => {
      const chunk: any[] = chatDay.msgs.slice(start, start + 3);
      const lead = chunk.find((message) => smartSummaryClean(message.translation || message.text).length >= 8);
      const attachment = chunk.find((message) => message.attach);
      if (!lead && !attachment) {
        return [];
      }
      const refs = chunk.map((_, index) => dayIndex + '.' + (start + index));
      if (!lead) {
        return [{ messageRefs: refs, text: first(attachment.sender) + ' שיתף/ה ' + attachmentLabel(attachment) + '.' }];
      }
      const text = smartSummaryClean(lead.translation || lead.text),
        author = first(lead.sender);
      const reply = chunk.find((message) => message !== lead && message.sender !== lead.sender);
      const sentence = /\?\s*$/.test(text)
        ? author + ' ביקש/ה לברר: ' + smartSummaryTopic(text) + (reply ? '; ' + first(reply.sender) + ' השיב/ה' : '')
        : author + ' עדכן/ה — ' + smartSummaryTopic(text);
      return [
        {
          messageRefs: refs,
          text: sentence + (attachment ? ' (צורף/ה ' + attachmentLabel(attachment) + ')' : '') + '.',
        },
      ];
    });
}
export function smartSummaryBuild(
  chat: Pick<Chat, 'id' | 'days'>,
  days: number,
  peopleById: Record<string, Person>,
): SmartSummary {
  const author = SMART_SUMMARY_AUTHOR[chat.id];
  const raw =
    author ||
    chat.days.flatMap((chatDay, index) =>
      smartSummaryAge(chatDay.date) < days ? smartSummaryAuto(chat, index, peopleById) : [],
    );
  const ids = new Set<string>(),
    people = new Set<string>();
  const sentences = raw
    .map((entry) => {
      const messages = entry.messageRefs
        .map((ref) => {
          const [dayIndex, messageIndex] = ref.split('.').map(Number);
          const day = chat.days[dayIndex];
          return day && day.msgs[messageIndex] ? { message: day.msgs[messageIndex], date: day.date } : null;
        })
        .filter(Boolean) as { message: any; date: string }[];
      return { text: entry.text, messages };
    })
    .filter((entry) => entry.messages.length && entry.messages.some((message) => smartSummaryAge(message.date) < days));
  sentences.forEach((sentence) =>
    sentence.messages.forEach((message) => {
      ids.add(message.message.id);
      people.add(message.message.sender);
    }),
  );
  return {
    sentences: sentences.map((sentence) => ({
      text: sentence.text,
      ids: sentence.messages.map((message) => message.message.id),
    })),
    messageCount: ids.size,
    peopleCount: people.size,
  };
}
export function smartSummaryNavigationOf(
  chat: ChatSummary,
  sum: SmartSummary,
  days: number,
): SmartSummaryNavigationSource {
  const items: SmartSummaryNavigationItem[] = [];
  sum.sentences.forEach((sentence, index) => sentence.ids.forEach((id) => items.push({ id, sentenceIndex: index })));
  return { chatId: chat.id, title: chat.title, days, sentences: sum.sentences.map((sentence) => sentence.text), items };
}
