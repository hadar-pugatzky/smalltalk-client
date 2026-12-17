import { Message } from '../types/chat.types';

/** short human description of any message type (list previews, reply quotes) */
export function describe(message: Message): string {
  if (message.deleted) {
    return '🚫 הודעה זו נמחקה';
  }
  if (message.sticker) {
    return message.sticker + ' מדבקה';
  }
  if (message.call) {
    return message.call.missed
      ? '📵 שיחה ' + (message.call.video ? 'וידאו ' : '') + 'שלא נענתה'
      : (message.call.video ? '📹 שיחת וידאו' : '📞 שיחה קולית') + (message.call.dur ? ' · ' + message.call.dur : '');
  }
  if (message.poll) {
    return '📊 סקר: ' + message.poll.question;
  }
  if (message.location) {
    return (message.location.live ? '📍 מיקום חי' : '📍 מיקום') + ' · ' + message.location.name;
  }
  if (message.contact) {
    return '👤 איש קשר: ' + message.contact.name;
  }
  if (message.text) {
    return message.text;
  }
  if (message.link) {
    return '🔗 ' + message.link.title;
  }
  if (message.attach) {
    const attachment = message.attach;
    const label = (
      {
        image: '📷 תמונה',
        video: '🎬 וידאו',
        gif: 'GIF',
        pdf: '📄 ',
        doc: '📄 ',
        xls: '📊 ',
        csv: '📊 ',
        ppt: '📽️ ',
        txt: '📝 ',
        zip: '🗜️ ',
        music: '🎵 ',
      } as any
    )[attachment.kind];
    if (attachment.kind === 'audio') {
      return attachment.voice ? '🎙️ הודעה קולית (' + attachment.dur + ')' : '🎙️ ' + attachment.name;
    }
    if (['pdf', 'doc', 'xls', 'csv', 'ppt', 'txt', 'zip', 'music'].includes(attachment.kind)) {
      return label + attachment.name;
    }
    return label || 'קובץ';
  }
  return message.translation || '';
}
