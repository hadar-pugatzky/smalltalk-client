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
    labels = texts.labels;
  const isInvoice = PREVIEW_INVOICE.test(attachment.name);
  const organization = texts.organizations[previewHash(attachment.name) % texts.organizations.length];
  const blocks: DocumentBlock[] = [];
  const table = (rows: number) => {
    const tableRows = Array.from({ length: rows }, () => {
      const quantity = 1 + Math.floor(random() * 9),
        price = 40 + Math.floor(random() * 900);
      return [previewPick(random, texts.items), quantity, price, quantity * price];
    });
    blocks.push({ type: 'table', rows: tableRows, subtotal: tableRows.reduce((total, row) => total + (row[3] as number), 0) });
  };
  if (pageIndex === 0) {
    blocks.push({
      type: 'head',
      logo: organization.replace(/[^\p{L}]/gu, '')[0],
      organization,
      reference: `${labels.reference} ${1000 + (previewHash(attachment.name) % 9000)} · ${labels.date} 12.09.2024`,
    });
    blocks.push({ type: 'title', text: previewTitle(attachment.name) });
    if (isInvoice) {
      blocks.push({ type: 'small', text: `${labels.to}: ${previewPick(random, texts.people)}`, marginBottom: 14 });
      table(6 + Math.floor(random() * 4));
      blocks.push({ type: 'paragraph', text: previewPick(random, texts.paragraphs) });
    } else {
      range(3).forEach((index) => {
        blocks.push({ type: 'paragraph', text: previewPick(random, texts.paragraphs) });
      });
    }
  } else {
    blocks.push({ type: 'heading', text: `${pageIndex}. ${texts.headings[pageIndex % texts.headings.length]}` });
    range(2).forEach((index) => {
      blocks.push({ type: 'paragraph', number: `${pageIndex}.${index + 1}`, text: previewPick(random, texts.paragraphs) });
    });
    if (pageIndex % 3 === 2) {
      table(4);
    } else {
      blocks.push({ type: 'heading', text: `${pageIndex}.3 ${texts.headings[(pageIndex + 3) % texts.headings.length]}` });
    }
    range(pageIndex % 3 === 2 ? 1 : 3).forEach((index) => {
      blocks.push({ type: 'paragraph', text: previewPick(random, texts.paragraphs) });
    });
  }
  return {
    blocks,
    labels,
    sign: pageIndex === total - 1 && total > 1,
    footer: `${labels.page} ${pageIndex + 1} ${labels.of} ${total}`,
  };
}
export function slideModel(attachment: any, index: number, lang: string): Slide {
  const texts = previewTexts(lang),
    random = previewRandom(previewHash(attachment.name + 's' + index)),
    hue = previewHash(attachment.name) % 360;
  if (index === 0) {
    return {
      title: true,
      kicker: texts.organizations[previewHash(attachment.name) % texts.organizations.length],
      bigText: previewTitle(attachment.name),
      hue,
      number: 1,
    };
  }
  const variant = index % 3;
  const bullets = Array.from({ length: 3 + (index % 2) }, () => previewPick(random, texts.bullets));
  const chart = variant === 1 ? Array.from({ length: 6 }, () => 25 + random() * 70) : undefined;
  return { title: false, heading: texts.slides[index % texts.slides.length], bullets, variant, chart, hue, number: index + 1 };
}
