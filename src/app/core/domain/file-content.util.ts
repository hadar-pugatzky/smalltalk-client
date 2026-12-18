import { corpus } from '../data/corpus.db';
import { Chat, Message, VoiceTranscriptSegment } from '../types/chat.types';
import {
  PREVIEW_INVOICE,
  PREVIEW_TEXT,
  FILE_CONTENT_TEXTS,
  FILE_CONTENT_UNITS,
  OCR_TEXT,
  STICKER_TEXTS,
  isVoiceTranscriptEnabled,
  isFileContentEnabled,
} from '../consts/file-content.consts';

/* ============================================================
   File content generators — deterministic mock contents for every
   attachment (document pages, sheets, slides, text, transcripts), shared by
   the file viewer and by search (extracted text is searchable).
   ============================================================ */
export const previewHash = (value) =>
  [...String(value)].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 7);
export const previewRandom = (seed) => {
  const state = { seed: seed >>> 0 || 1 };
  return () => (state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0) / 4294967296;
};
export const previewPick = (random, items) => items[Math.floor(random() * items.length)];
export const previewLang = (name) =>
  /[\u0600-\u06FF]/.test(name)
    ? 'ar'
    : /[\u0400-\u04FF]/.test(name)
      ? 'ru'
      : /[\u0590-\u05FF]/.test(name)
        ? 'he'
        : 'en';
export const previewDirection = (lang) => (lang === 'he' || lang === 'ar' ? 'rtl' : 'ltr');
export const previewTitle = (name) => name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ');
export const previewExtension = (name) => (name.match(/\.([^.]+)$/) || [, ''])[1].toLowerCase();
export const previewDurationSeconds = (duration) => {
  if (!duration) {
    return 14;
  }
  const parts = String(duration).split(':').map(Number);
  return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
};
export const previewFormat = (seconds) => {
  seconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(seconds / 3600),
    minutes = Math.floor((seconds % 3600) / 60),
    remainingSeconds = seconds % 60;
  return (
    (hours ? hours + ':' + String(minutes).padStart(2, '0') : minutes) + ':' + String(remainingSeconds).padStart(2, '0')
  );
};
export const previewPages = (attachment) =>
  attachment.pages ||
  Math.max(1, Math.min(24, Math.round((parseFloat(attachment.size) || 1) * (/MB/.test(attachment.size) ? 6 : 0.02))));
export const previewTexts = (lang) => PREVIEW_TEXT[lang] || PREVIEW_TEXT.en;

export const previewSeekFraction = (event, element) => {
  const rect = element.getBoundingClientRect();
  return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
};
export const previewDragSeek = (event, element, callback) => {
  if (event.button !== 0) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  callback(previewSeekFraction(event, element));
  const onMove = (moveEvent) => callback(previewSeekFraction(moveEvent, element)),
    shield = document.createElement('div'),
    onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.classList.remove('preview-dragging');
      shield.remove();
    };
  // full-screen layer: keeps the grabbing cursor over every element while scrubbing
  shield.className = 'preview-drag-shield';
  document.body.appendChild(shield);
  document.body.classList.add('preview-dragging');
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
};
export function previewAudioLang(item, chat) {
  if (item.kind === 'music') {
    return null;
  }
  const all = chat ? chat.days.flatMap((day) => day.msgs) : [];
  const source =
    all.find((candidate) => candidate.sender === item.sender && candidate.language) ||
    all.find((candidate) => candidate.language);
  return source ? source.language : 'he';
}
export function previewMakeVoiceTranscript(name, duration, lang): VoiceTranscriptSegment[] {
  const source = previewTexts(lang).trans,
    count = Math.max(2, Math.min(5, Math.ceil(previewDurationSeconds(duration) / 15))),
    off = previewHash(name) % source.length;
  const english = PREVIEW_TEXT.en.trans;
  return Array.from({ length: Math.min(count, source.length) }, (_, index) => {
    const sourceIndex = (off + index) % source.length,
      segment = source[sourceIndex];
    return Array.isArray(segment)
      ? [segment[0], segment[1]]
      : [segment, english[sourceIndex] ? english[sourceIndex][0] : null];
  });
}

/* ---------- voice-note transcripts: attached to messages so every search can reach them ---------- */
export function attachTranscript(message: Message, chat: Chat) {
  const attachment = message.attach;
  /* hidden while the data has no real transcripts */
  if (!isVoiceTranscriptEnabled) {
    return;
  }
  if (!attachment || attachment.kind !== 'audio' || message.deleted || message.voiceTranscript) {
    return;
  }
  const lang = previewAudioLang({ kind: 'audio', sender: message.sender }, chat);
  const segments = previewMakeVoiceTranscript(attachment.name, attachment.dur, lang);
  message.voiceTranscript = { language: lang, segments };
  message.voiceTranscriptText = segments.map((segment) => segment[0]).join(' ');
  message.voiceTranscriptTranslation = segments
    .map((segment) => segment[1] || '')
    .join(' ')
    .trim();
}
/* ---------- searchable inner content: text extracted from documents / OCR on images / text on stickers ---------- */
// mirrors the viewer generators page-by-page, so whatever is visible in the viewer is searchable
export function previewDocumentPagesText(attachment) {
  const lang = previewLang(attachment.name),
    texts = previewTexts(lang),
    labels = texts.labels,
    total = previewPages(attachment),
    isInvoice = PREVIEW_INVOICE.test(attachment.name);
  const organization = texts.organizations[previewHash(attachment.name) % texts.organizations.length];
  return Array.from({ length: total }, (_, index) => {
    const random = previewRandom(previewHash(attachment.name + index)),
      blocks = [];
    const paras = (count) => Array.from({ length: count }, () => previewPick(random, texts.paragraphs));
    const table = (rows) =>
      Array.from({ length: rows }, () => {
        const quantity = 1 + Math.floor(random() * 9),
          price = 40 + Math.floor(random() * 900);
        return previewPick(random, texts.items) + ' ' + quantity + ' × ' + price;
      }).join(' · ');
    if (index === 0) {
      blocks.push(
        organization,
        labels.reference + ' ' + (1000 + (previewHash(attachment.name) % 9000)) + ' · ' + labels.date + ' 12.09.2024',
        previewTitle(attachment.name),
      );
      if (isInvoice) {
        blocks.push(labels.to + ': ' + previewPick(random, texts.people));
        blocks.push(table(6 + Math.floor(random() * 4)));
        blocks.push(previewPick(random, texts.paragraphs));
      } else {
        blocks.push(...paras(3));
      }
    } else {
      blocks.push(index + '. ' + texts.headings[index % texts.headings.length], ...paras(2));
      if (index % 3 === 2) {
        blocks.push(table(4));
      } else {
        blocks.push(texts.headings[(index + 3) % texts.headings.length]);
      }
      blocks.push(...paras(index % 3 === 2 ? 1 : 3));
    }
    return { number: index + 1, text: blocks.join(' ') };
  });
}
export function previewSlidesText(attachment) {
  const lang = previewLang(attachment.name),
    texts = previewTexts(lang),
    total = attachment.pages || 10;
  return Array.from({ length: total }, (_, index) => {
    const random = previewRandom(previewHash(attachment.name + 's' + index));
    return {
      number: index + 1,
      text:
        index === 0
          ? [
              texts.organizations[previewHash(attachment.name) % texts.organizations.length],
              previewTitle(attachment.name),
              '09 · 2024',
            ].join(' ')
          : [
              texts.slides[index % texts.slides.length],
              ...Array.from({ length: 3 + (index % 2) }, () => previewPick(random, texts.bullets)),
            ].join(' · '),
    };
  });
}
export function previewSheetText(attachment) {
  const texts = previewTexts(previewLang(attachment.name)),
    random = previewRandom(previewHash(attachment.name + 0)),
    rows = [texts.columns.join(' · ')];
  Array.from({ length: 28 }).forEach(() => {
    const day = 1 + Math.floor(random() * 28);
    rows.push(
      [
        String(day).padStart(2, '0') + '.09.2024',
        previewPick(random, texts.items),
        previewPick(random, texts.people),
        1 + Math.floor(random() * 20),
        (100 + Math.floor(random() * 9000)).toLocaleString(),
        previewPick(random, texts.status),
      ].join(' · '),
    );
  });
  return rows.map((row, index) => ({ number: index + 1, text: row }));
}
export function previewPlainText(attachment) {
  const texts = previewTexts(previewLang(attachment.name));
  const lines = /קניות|list|shopping/i.test(attachment.name)
    ? texts.list
    : /תמלול|transcript/i.test(attachment.name)
      ? texts.trans.map((translation) => (Array.isArray(translation) ? translation[0] : translation))
      : texts.paragraphs.concat(texts.paragraphs.slice(0, 3));
  return lines.map((line, index) => ({ number: index + 1, text: line }));
}
export function attachContent(message: Message) {
  if (message.sticker && !message.stickerText) {
    message.stickerText = STICKER_TEXTS[message.sticker] || '';
  }
  /* hidden while the data has no real text read out of attachments */
  if (!isFileContentEnabled) {
    return;
  }
  const attachment = message.attach;
  if (
    !attachment ||
    message.deleted ||
    message.fileContent ||
    !FILE_CONTENT_TEXTS[attachment.kind] ||
    (attachment.kind === 'image' && !OCR_TEXT.test(attachment.name)) ||
    /\.log$/i.test(attachment.name)
  ) {
    return;
  }
  const pages = attachPages(attachment);
  message.fileContent = {
    label: FILE_CONTENT_TEXTS[attachment.kind],
    unit: FILE_CONTENT_UNITS[attachment.kind] || null,
    pages,
    text: pages.map((page) => page.text).join(' \n '),
  };
}
function attachPages(attachment) {
  if (attachment.kind === 'pdf' || attachment.kind === 'doc') {
    return previewDocumentPagesText(attachment);
  }
  if (attachment.kind === 'ppt') {
    return previewSlidesText(attachment);
  }
  if (attachment.kind === 'xls' || (attachment.kind as string) === 'sheet') {
    return previewSheetText(attachment);
  }
  if (attachment.kind === 'txt') {
    return previewPlainText(attachment);
  }
  const texts = previewTexts(previewLang(attachment.name)),
    random = previewRandom(previewHash(attachment.name));
  return [
    {
      number: 1,
      text: [
        previewPick(random, texts.organizations),
        texts.labels.to + ' ' + previewPick(random, texts.people),
        previewPick(random, texts.paragraphs),
      ].join(' '),
    },
  ];
}
export const messageHaystack = (message) =>
  [message.text, message.voiceTranscriptText, message.fileContent && message.fileContent.text, message.stickerText]
    .filter(Boolean)
    .join(' ');
// search is source-text only (no translations): body → voice transcript → file content → sticker text
export function findMatchText(
  message: Message,
  terms: string[],
  sources?: string[] | null,
): { text: string; source: string } {
  const lowerTerms = (terms || []).filter(Boolean).map((term) => String(term).toLowerCase());
  const has = (text) => !!text && lowerTerms.some((term) => text.toLowerCase().includes(term));
  if (sources) {
    if (sources.includes('voiceTranscript') && has(message.voiceTranscriptText)) {
      return { text: message.voiceTranscriptText, source: 'voiceTranscript' };
    }
    if (sources.includes('fileContent') && message.fileContent && has(message.fileContent.text)) {
      return { text: message.fileContent.text, source: 'fileContent' };
    }
    if (sources.includes('text') && has(message.text)) {
      return { text: message.text, source: 'text' };
    }
  }
  if (has(message.text)) {
    return { text: message.text, source: 'text' };
  }
  if (has(message.voiceTranscriptText)) {
    return { text: message.voiceTranscriptText, source: 'voiceTranscript' };
  }
  if (message.fileContent && has(message.fileContent.text)) {
    return { text: message.fileContent.text, source: 'fileContent' };
  }
  if (has(message.stickerText)) {
    return { text: message.stickerText, source: 'sticker' };
  }
  return {
    text:
      message.text || message.translation || message.voiceTranscriptText || (message.attach ? message.attach.name : ''),
    source: 'text',
  };
}

/** enrich the corpus once at load: voice transcripts + searchable file contents */
export function enrichCorpus(): void {
  corpus.chats.forEach((chat) =>
    chat.days.forEach((chatDay) =>
      chatDay.msgs.forEach((message) => {
        attachTranscript(message, chat);
        attachContent(message);
      }),
    ),
  );
}
