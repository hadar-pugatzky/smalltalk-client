import { D } from '../data/corpus.db';
import { Chat, Message } from '../types/corpus.types';
import { PV_INVOICE, PV_TXT, ST_FC, ST_FC_UNIT, ST_OCR, ST_STK } from '../consts/file-content.consts';

/* ============================================================
   File content generators — deterministic mock contents for every
   attachment (document pages, sheets, slides, text, transcripts), shared by
   the file viewer and by search (extracted text is searchable).
   ============================================================ */
export const pvHash = (s) => [...String(s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
export const pvRand = (seed) => {
  const st = { s: seed >>> 0 || 1 };
  return () => (st.s = (Math.imul(st.s, 1664525) + 1013904223) >>> 0) / 4294967296;
};
export const pvPick = (r, a) => a[Math.floor(r() * a.length)];
export const pvLang = (name) =>
  /[\u0600-\u06FF]/.test(name)
    ? 'ar'
    : /[\u0400-\u04FF]/.test(name)
      ? 'ru'
      : /[\u0590-\u05FF]/.test(name)
        ? 'he'
        : 'en';
export const pvDir = (l) => (l === 'he' || l === 'ar' ? 'rtl' : 'ltr');
export const pvTitle = (name) => name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ');
export const pvExt = (name) => (name.match(/\.([^.]+)$/) || [, ''])[1].toLowerCase();
export const pvDurSec = (d) => {
  if (!d) {
    return 14;
  }
  const p = String(d).split(':').map(Number);
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
};
export const pvFmt = (s) => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
};
export const pvPages = (att) =>
  att.pages || Math.max(1, Math.min(24, Math.round((parseFloat(att.size) || 1) * (/MB/.test(att.size) ? 6 : 0.02))));
export const pvT = (l) => PV_TXT[l] || PV_TXT.en;

export const pvSeekFrac = (e, el) => {
  const b = el.getBoundingClientRect();
  return Math.max(0, Math.min(1, (e.clientX - b.left) / b.width));
};
export const pvDragSeek = (e, el, fn) => {
  if (e.button !== 0) {
    return;
  }
  e.preventDefault();
  e.stopPropagation();
  fn(pvSeekFrac(e, el));
  const mv = (ev) => fn(pvSeekFrac(ev, el)),
    shield = document.createElement('div'),
    up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      document.body.classList.remove('pv-dragging');
      shield.remove();
    };
  // full-screen layer: keeps the grabbing cursor over every element while scrubbing
  shield.className = 'pv-drag-shield';
  document.body.appendChild(shield);
  document.body.classList.add('pv-dragging');
  window.addEventListener('pointermove', mv);
  window.addEventListener('pointerup', up);
};
export function pvAudioLang(item, chat) {
  if (item.kind === 'music') {
    return null;
  }
  const all = chat ? chat.days.flatMap((d) => d.msgs) : [];
  const m = all.find((x) => x.sender === item.sender && x.lang) || all.find((x) => x.lang);
  return m ? m.lang : 'he';
}
export function pvMakeVt(name, dur, lang) {
  const src = pvT(lang).trans,
    n = Math.max(2, Math.min(5, Math.ceil(pvDurSec(dur) / 15))),
    off = pvHash(name) % src.length;
  const en = PV_TXT.en.trans;
  return Array.from({ length: Math.min(n, src.length) }, (_, i) => {
    const k = (off + i) % src.length,
      s = src[k];
    return Array.isArray(s) ? [s[0], s[1]] : [s, en[k] ? en[k][0] : null];
  });
}

/* ---------- voice-note transcripts: attached to messages so every search can reach them ---------- */
export function stAttachTranscript(m: Message, chat: Chat) {
  const a = m.attach;
  if (!a || a.kind !== 'audio' || m.deleted || m.vt) {
    return;
  }
  const lang = pvAudioLang({ kind: 'audio', sender: m.sender }, chat);
  const segs = pvMakeVt(a.name, a.dur, lang);
  m.vt = { lang, segs };
  m.vtText = segs.map((s) => s[0]).join(' ');
  m.vtTr = segs
    .map((s) => s[1] || '')
    .join(' ')
    .trim();
}
/* ---------- searchable inner content: text extracted from documents / OCR on images / text on stickers ---------- */
// mirrors the viewer generators page-by-page, so whatever is visible in the viewer is searchable
export function pvDocPagesText(att) {
  const lang = pvLang(att.name),
    T = pvT(lang),
    L = T.L,
    total = pvPages(att),
    isInv = PV_INVOICE.test(att.name);
  const org = T.org[pvHash(att.name) % T.org.length];
  return Array.from({ length: total }, (_, idx) => {
    const r = pvRand(pvHash(att.name + idx)),
      x = [];
    const paras = (n) => Array.from({ length: n }, () => pvPick(r, T.para));
    const table = (rows) =>
      Array.from({ length: rows }, () => {
        const q = 1 + Math.floor(r() * 9),
          p = 40 + Math.floor(r() * 900);
        return pvPick(r, T.items) + ' ' + q + ' × ' + p;
      }).join(' · ');
    if (idx === 0) {
      x.push(org, L.ref + ' ' + (1000 + (pvHash(att.name) % 9000)) + ' · ' + L.date + ' 12.09.2024', pvTitle(att.name));
      if (isInv) {
        x.push(L.to + ': ' + pvPick(r, T.people));
        x.push(table(6 + Math.floor(r() * 4)));
        x.push(pvPick(r, T.para));
      } else {
        x.push(...paras(3));
      }
    } else {
      x.push(idx + '. ' + T.heads[idx % T.heads.length], ...paras(2));
      if (idx % 3 === 2) {
        x.push(table(4));
      } else {
        x.push(T.heads[(idx + 3) % T.heads.length]);
      }
      x.push(...paras(idx % 3 === 2 ? 1 : 3));
    }
    return { n: idx + 1, text: x.join(' ') };
  });
}
export function pvSlidesText(att) {
  const lang = pvLang(att.name),
    T = pvT(lang),
    total = att.pages || 10;
  return Array.from({ length: total }, (_, idx) => {
    const r = pvRand(pvHash(att.name + 's' + idx));
    return {
      n: idx + 1,
      text:
        idx === 0
          ? [T.org[pvHash(att.name) % T.org.length], pvTitle(att.name), '09 · 2024'].join(' ')
          : [
              T.slides[idx % T.slides.length],
              ...Array.from({ length: 3 + (idx % 2) }, () => pvPick(r, T.bullets)),
            ].join(' · '),
    };
  });
}
export function pvSheetText(att) {
  const T = pvT(pvLang(att.name)),
    r = pvRand(pvHash(att.name + 0)),
    rows = [T.cols.join(' · ')];
  Array.from({ length: 28 }).forEach(() => {
    const d = 1 + Math.floor(r() * 28);
    rows.push(
      [
        String(d).padStart(2, '0') + '.09.2024',
        pvPick(r, T.items),
        pvPick(r, T.people),
        1 + Math.floor(r() * 20),
        (100 + Math.floor(r() * 9000)).toLocaleString(),
        pvPick(r, T.status),
      ].join(' · '),
    );
  });
  return rows.map((t, i) => ({ n: i + 1, text: t }));
}
export function pvTxtText(att) {
  const T = pvT(pvLang(att.name));
  const lines = /קניות|list|shopping/i.test(att.name)
    ? T.list
    : /תמלול|transcript/i.test(att.name)
      ? T.trans.map((x) => (Array.isArray(x) ? x[0] : x))
      : T.para.concat(T.para.slice(0, 3));
  return lines.map((t, i) => ({ n: i + 1, text: t }));
}
export function stAttachContent(m: Message) {
  if (m.sticker && !m.stkText) {
    m.stkText = ST_STK[m.sticker] || '';
  }
  const a = m.attach;
  if (
    !a ||
    m.deleted ||
    m.fc ||
    !ST_FC[a.kind] ||
    (a.kind === 'image' && !ST_OCR.test(a.name)) ||
    /\.log$/i.test(a.name)
  ) {
    return;
  }
  const pages = attachPages(a);
  m.fc = { label: ST_FC[a.kind], unit: ST_FC_UNIT[a.kind] || null, pages, text: pages.map((p) => p.text).join(' \n ') };
}
function attachPages(a) {
  if (a.kind === 'pdf' || a.kind === 'doc') {
    return pvDocPagesText(a);
  }
  if (a.kind === 'ppt') {
    return pvSlidesText(a);
  }
  if (a.kind === 'xls' || (a.kind as string) === 'sheet') {
    return pvSheetText(a);
  }
  if (a.kind === 'txt') {
    return pvTxtText(a);
  }
  const t = pvT(pvLang(a.name)),
    r = pvRand(pvHash(a.name));
  return [{ n: 1, text: [pvPick(r, t.org), t.L.to + ' ' + pvPick(r, t.people), pvPick(r, t.para)].join(' ') }];
}
export const stHay = (m) => [m.text, m.vtText, m.fc && m.fc.text, m.stkText].filter(Boolean).join(' ');
// search is source-text only (no translations): body → voice transcript → file content → sticker text
export function stMatchText(m: Message, terms: string[], srcs?: string[] | null): { text: string; src: string } {
  const ts = (terms || []).filter(Boolean).map((t) => String(t).toLowerCase());
  const has = (s) => !!s && ts.some((t) => s.toLowerCase().includes(t));
  if (srcs) {
    if (srcs.includes('vt') && has(m.vtText)) {
      return { text: m.vtText, src: 'vt' };
    }
    if (srcs.includes('fc') && m.fc && has(m.fc.text)) {
      return { text: m.fc.text, src: 'fc' };
    }
    if (srcs.includes('text') && has(m.text)) {
      return { text: m.text, src: 'text' };
    }
  }
  if (has(m.text)) {
    return { text: m.text, src: 'text' };
  }
  if (has(m.vtText)) {
    return { text: m.vtText, src: 'vt' };
  }
  if (m.fc && has(m.fc.text)) {
    return { text: m.fc.text, src: 'fc' };
  }
  if (has(m.stkText)) {
    return { text: m.stkText, src: 'stk' };
  }
  return { text: m.text || m.tr || m.vtText || (m.attach ? m.attach.name : ''), src: 'text' };
}

/** enrich the corpus once at load: voice transcripts + searchable file contents */
export function enrichCorpus(): void {
  D.chats.forEach((c) =>
    c.days.forEach((d) =>
      d.msgs.forEach((m) => {
        stAttachTranscript(m, c);
        stAttachContent(m);
      }),
    ),
  );
}
