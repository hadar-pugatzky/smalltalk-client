import { range } from '@core/domain/array.util';
import { previewHash, previewPick, previewRandom, previewTexts, previewTitle } from '@core/domain/file-content.util';
import { PREVIEW_INVOICE } from '@core/consts/file-content.consts';
import { DocumentBlock, DocumentPage, Slide } from '@features/details/types/document-pages.types';

/**
 * Fake document page model (PDF / Word preview). Random draws are taken in the
 * same order as the prototype's render, so the same file always looks the same.
 */
export function documentPage(attachment: any, pageIndex: number, total: number, lang: string): DocumentPage {
  const texts = previewTexts(lang),
    random = previewRandom(previewHash(attachment.name + pageIndex)),
    labels = texts.L;
  const isInvoice = PREVIEW_INVOICE.test(attachment.name);
  const organization = texts.org[previewHash(attachment.name) % texts.org.length];
  const blocks: DocumentBlock[] = [];
  const table = (rows: number) => {
    const its = Array.from({ length: rows }, () => {
      const quantity = 1 + Math.floor(random() * 9),
        price = 40 + Math.floor(random() * 900);
      return [previewPick(random, texts.items), quantity, price, quantity * price];
    });
    blocks.push({ t: 'table', rows: its, sub: its.reduce((total, row) => total + (row[3] as number), 0) });
  };
  if (pageIndex === 0) {
    blocks.push({
      t: 'head',
      logo: organization.replace(/[^\p{L}]/gu, '')[0],
      org: organization,
      ref: `${labels.ref} ${1000 + (previewHash(attachment.name) % 9000)} · ${labels.date} 12.09.2024`,
    });
    blocks.push({ t: 'title', text: previewTitle(attachment.name) });
    if (isInvoice) {
      blocks.push({ t: 'small', text: `${labels.to}: ${previewPick(random, texts.people)}`, mb: 14 });
      table(6 + Math.floor(random() * 4));
      blocks.push({ t: 'p', text: previewPick(random, texts.para) });
    } else {
      range(3).forEach((index) => {
        blocks.push({ t: 'p', text: previewPick(random, texts.para) });
      });
    }
  } else {
    blocks.push({ t: 'h2', text: `${pageIndex}. ${texts.heads[pageIndex % texts.heads.length]}` });
    range(2).forEach((index) => {
      blocks.push({ t: 'p', n: `${pageIndex}.${index + 1}`, text: previewPick(random, texts.para) });
    });
    if (pageIndex % 3 === 2) {
      table(4);
    } else {
      blocks.push({ t: 'h2', text: `${pageIndex}.3 ${texts.heads[(pageIndex + 3) % texts.heads.length]}` });
    }
    range(pageIndex % 3 === 2 ? 1 : 3).forEach((index) => {
      blocks.push({ t: 'p', text: previewPick(random, texts.para) });
    });
  }
  return {
    blocks,
    L: labels,
    sign: pageIndex === total - 1 && total > 1,
    foot: `${labels.page} ${pageIndex + 1} ${labels.of} ${total}`,
  };
}
export function slideModel(attachment: any, index: number, lang: string): Slide {
  const texts = previewTexts(lang),
    random = previewRandom(previewHash(attachment.name + 's' + index)),
    hue = previewHash(attachment.name) % 360;
  if (index === 0) {
    return {
      title: true,
      kicker: texts.org[previewHash(attachment.name) % texts.org.length],
      big: previewTitle(attachment.name),
      hue,
      num: 1,
    };
  }
  const variant = index % 3;
  const bullets = Array.from({ length: 3 + (index % 2) }, () => previewPick(random, texts.bullets));
  const chart = variant === 1 ? Array.from({ length: 6 }, () => 25 + random() * 70) : undefined;
  return { title: false, h: texts.slides[index % texts.slides.length], bullets, variant, chart, hue, num: index + 1 };
}
