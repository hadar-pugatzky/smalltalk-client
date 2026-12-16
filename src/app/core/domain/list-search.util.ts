import { MESSAGE_MATCH_ATTACHMENT } from '../consts/query.consts';
import { MessageMatchSource } from '../types/query.types';

function messageMatchWindow(part: any, unit: string, query: string) {
  const text = part.text,
    found = text.toLowerCase().indexOf(query),
    start = Math.max(0, found - 24);
  return (unit ? unit + ' ' + part.number + ' · ' : '') + (start > 0 ? '…' : '') + text.slice(start);
}

export function messageMatchSource(message: any, query: string): MessageMatchSource | null {
  const has = (value: any) => !!value && String(value).toLowerCase().includes(query);
  const kindOf = () =>
    message.voiceTranscript || (message.attach && message.attach.voice)
      ? ['mic', 'הודעה קולית']
      : message.attach
        ? (MESSAGE_MATCH_ATTACHMENT[message.attach.kind] || ['file', 'קובץ']).map((label, index) =>
            index ? label.replace('שם ', '') : label,
          )
        : message.link
          ? ['link', 'קישור']
          : message.location
            ? ['location', 'מיקום']
            : message.poll
              ? ['poll', 'סקר']
              : message.contact
                ? ['user', 'איש קשר']
                : null;
  if (has(message.text)) {
    const kind = kindOf();
    return {
      text: message.text,
      icon: kind ? kind[0] : undefined,
      label: kind ? 'כיתוב · ' + kind[1] : undefined,
      kind: true,
    };
  }
  if (has(message.voiceTranscriptText)) {
    return { text: message.voiceTranscriptText, icon: 'mic', label: 'התאמה בתמלול' };
  }
  if (message.fileContent && has(message.fileContent.text)) {
    return {
      text: messageMatchWindow(
        message.fileContent.pages.find((page: any) => has(page.text)),
        message.fileContent.unit,
        query,
      ),
      icon: (MESSAGE_MATCH_ATTACHMENT[message.attach.kind] || ['file'])[0],
      label: 'התאמה ב' + message.fileContent.label,
    };
  }
  if (has(message.stickerText)) {
    return { text: message.sticker + ' ' + message.stickerText, icon: 'image', label: 'התאמה בטקסט המדבקה' };
  }
  if (message.attach && has(message.attach.name)) {
    const labels = MESSAGE_MATCH_ATTACHMENT[message.attach.kind] || ['file', 'שם קובץ'];
    return { text: message.attach.name, icon: labels[0], label: 'התאמה ב' + labels[1] };
  }
  if (message.link && (has(message.link.title) || has(message.link.description) || has(message.link.url))) {
    return {
      text: has(message.link.title)
        ? message.link.title
        : has(message.link.description)
          ? message.link.description
          : message.link.url,
      icon: 'link',
      label: 'התאמה בקישור',
    };
  }
  if (message.location && (has(message.location.name) || has(message.location.address))) {
    return {
      text: has(message.location.name) ? message.location.name : message.location.address,
      icon: 'location',
      label: 'התאמה במיקום',
    };
  }
  if (
    message.poll &&
    (has(message.poll.question) ||
      (message.poll.options || []).some((option: any) =>
        has(option && (option.t || option.text || option)),
      ))
  ) {
    return { text: message.poll.question, icon: 'poll', label: 'התאמה בסקר' };
  }
  if (message.contact && (has(message.contact.name) || has(message.contact.phone))) {
    return { text: message.contact.name + ' · ' + message.contact.phone, icon: 'user', label: 'התאמה באיש קשר' };
  }
  return null;
}
