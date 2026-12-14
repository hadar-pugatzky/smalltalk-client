/* where a chat-list search hit landed — plain text gets no badge; anything else is labelled */
const MM_ATT: Record<string, string[]> = { audio: ['music', 'שם קובץ שמע'], image: ['image', 'שם תמונה'], video: ['video', 'שם וידאו'], pdf: ['pdf', 'שם קובץ'], doc: ['doc', 'שם קובץ'], sheet: ['sheet', 'שם קובץ'], slides: ['slides', 'שם קובץ'] };

function mmWin(p: any, unit: string, q: string) {
  const t = p.text, i = t.toLowerCase().indexOf(q), st = Math.max(0, i - 24);
  return (unit ? unit + ' ' + p.n + ' · ' : '') + (st > 0 ? '…' : '') + t.slice(st);
}

export interface MmSource { text: string; icon?: string; label?: string; kind?: boolean; }

export function mmSource(m: any, q: string): MmSource | null {
  const has = (s: any) => !!s && String(s).toLowerCase().includes(q);
  const kindOf = () => m.vt || (m.attach && m.attach.voice) ? ['mic', 'הודעה קולית'] : m.attach ? (MM_ATT[m.attach.kind] || ['file', 'קובץ']).map((x, i) => i ? x.replace('שם ', '') : x)
    : m.link ? ['link', 'קישור'] : m.loc ? ['location', 'מיקום'] : m.poll ? ['poll', 'סקר'] : m.contact ? ['user', 'איש קשר'] : null;
  if (has(m.text)) { const k = kindOf(); return { text: m.text, icon: k ? k[0] : undefined, label: k ? 'כיתוב · ' + k[1] : undefined, kind: true }; }
  if (has(m.vtText)) return { text: m.vtText, icon: 'mic', label: 'התאמה בתמלול' };
  if (m.fc && has(m.fc.text)) return { text: mmWin(m.fc.pages.find((p: any) => has(p.text)), m.fc.unit, q), icon: (MM_ATT[m.attach.kind] || ['file'])[0], label: 'התאמה ב' + m.fc.label };
  if (has(m.stkText)) return { text: m.sticker + ' ' + m.stkText, icon: 'image', label: 'התאמה בטקסט המדבקה' };
  if (m.attach && has(m.attach.name)) { const a = MM_ATT[m.attach.kind] || ['file', 'שם קובץ']; return { text: m.attach.name, icon: a[0], label: 'התאמה ב' + a[1] }; }
  if (m.link && (has(m.link.title) || has(m.link.desc) || has(m.link.url))) return { text: has(m.link.title) ? m.link.title : has(m.link.desc) ? m.link.desc : m.link.url, icon: 'link', label: 'התאמה בקישור' };
  if (m.loc && (has(m.loc.name) || has(m.loc.addr))) return { text: has(m.loc.name) ? m.loc.name : m.loc.addr, icon: 'location', label: 'התאמה במיקום' };
  if (m.poll && (has(m.poll.q) || (m.poll.opts || m.poll.options || []).some((o: any) => has(o && (o.t || o.text || o))))) return { text: m.poll.q, icon: 'poll', label: 'התאמה בסקר' };
  if (m.contact && (has(m.contact.name) || has(m.contact.phone))) return { text: m.contact.name + ' · ' + m.contact.phone, icon: 'user', label: 'התאמה באיש קשר' };
  return null;
}
