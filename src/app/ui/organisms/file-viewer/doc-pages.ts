import { PV_INVOICE, pvHash, pvPick, pvRand, pvT, pvTitle } from '@core/domain/file-content';

/**
 * Fake document page model (PDF / Word preview). Random draws are taken in the
 * same order as the prototype's render, so the same file always looks the same.
 */
export type DocBlock =
  | { t: 'head'; logo: string; org: string; ref: string }
  | { t: 'title'; text: string }
  | { t: 'small'; text: string; mb?: number }
  | { t: 'p'; text: string; n?: string }
  | { t: 'h2'; text: string }
  | { t: 'table'; rows: (string | number)[][]; sub: number };

export interface DocPage { blocks: DocBlock[]; L: any; sign: boolean; foot: string; }

export function docPage(att: any, idx: number, total: number, lang: string): DocPage {
  const T = pvT(lang), r = pvRand(pvHash(att.name + idx)), L = T.L;
  const invoice = PV_INVOICE.test(att.name);
  const org = T.org[pvHash(att.name) % T.org.length];
  const blocks: DocBlock[] = [];
  const table = (rows: number) => {
    const its = Array.from({ length: rows }, () => { const q = 1 + Math.floor(r() * 9), p = 40 + Math.floor(r() * 900); return [pvPick(r, T.items), q, p, q * p]; });
    blocks.push({ t: 'table', rows: its, sub: its.reduce((a, x) => a + (x[3] as number), 0) });
  };
  if (idx === 0) {
    blocks.push({ t: 'head', logo: org.replace(/[^\p{L}]/gu, '')[0], org, ref: `${L.ref} ${1000 + pvHash(att.name) % 9000} · ${L.date} 12.09.2024` });
    blocks.push({ t: 'title', text: pvTitle(att.name) });
    if (invoice) {
      blocks.push({ t: 'small', text: `${L.to}: ${pvPick(r, T.people)}`, mb: 14 });
      table(6 + Math.floor(r() * 4));
      blocks.push({ t: 'p', text: pvPick(r, T.para) });
    } else for (let i = 0; i < 3; i++) blocks.push({ t: 'p', text: pvPick(r, T.para) });
  } else {
    blocks.push({ t: 'h2', text: `${idx}. ${T.heads[idx % T.heads.length]}` });
    for (let i = 0; i < 2; i++) blocks.push({ t: 'p', n: `${idx}.${i + 1}`, text: pvPick(r, T.para) });
    if (idx % 3 === 2) table(4); else blocks.push({ t: 'h2', text: `${idx}.3 ${T.heads[(idx + 3) % T.heads.length]}` });
    for (let i = 0; i < (idx % 3 === 2 ? 1 : 3); i++) blocks.push({ t: 'p', text: pvPick(r, T.para) });
  }
  return { blocks, L, sign: idx === total - 1 && total > 1, foot: `${L.page} ${idx + 1} ${L.of} ${total}` };
}

export interface Slide { title: boolean; kicker?: string; big?: string; h?: string; bullets?: string[]; variant?: number; chart?: number[]; hue: number; num: number; }
export function slideModel(att: any, idx: number, lang: string): Slide {
  const T = pvT(lang), r = pvRand(pvHash(att.name + 's' + idx)), hue = pvHash(att.name) % 360;
  if (idx === 0) return { title: true, kicker: T.org[pvHash(att.name) % T.org.length], big: pvTitle(att.name), hue, num: 1 };
  const variant = idx % 3;
  const bullets = Array.from({ length: 3 + (idx % 2) }, () => pvPick(r, T.bullets));
  const chart = variant === 1 ? Array.from({ length: 6 }, () => 25 + r() * 70) : undefined;
  return { title: false, h: T.slides[idx % T.slides.length], bullets, variant, chart, hue, num: idx + 1 };
}
