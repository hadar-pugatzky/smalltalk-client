import { D, appHas } from '../data/corpus.db';
import { Caps, capTokId, isCapTok } from './capsules.util';
import { Chat, Message } from '../types/corpus.types';
import { CAP_PREFIX } from '../consts/capsules.consts';
import { indexesOf, scanTo } from './text-scan.util';
import { FIELDS, KINDS, LANGS, NL_AND, NL_FIELDS, NL_NOT, NL_OR } from '../consts/query.consts';
import {
  ChatGroup,
  ExprTok,
  HlSeg,
  MatchRec,
  NlParse,
  NlTerm,
  QCond,
  QGroup,
  QNode,
  Query,
  RanQuery,
} from '../types/query.types';

const _qid = { n: 0 };
export const qid = (p: string) => p + ++_qid.n;
export const newCond = (field = 'content'): QCond => ({
  id: qid('c'),
  type: 'cond',
  field,
  op: FIELDS[field].ops[0],
  words: [],
  values: [],
  from: '',
  to: '',
  kind: 'image',
});
export const newGroup = (op: 'AND' | 'OR' = 'AND'): QGroup => ({
  id: qid('g'),
  type: 'group',
  op,
  children: [newCond()],
});

/* ---------- tree helpers ---------- */
export function treeRemove(node: QNode, id: string): QNode {
  if (node.type !== 'group') {
    return node;
  }
  return { ...node, children: node.children.filter((c) => c.id !== id).map((c) => treeRemove(c, id)) };
}
export function treeUpdate(node: QNode, id: string, patch: any): QNode {
  if (node.id === id) {
    return { ...node, ...patch };
  }
  if (node.type === 'group') {
    return { ...node, children: node.children.map((c) => treeUpdate(c, id, patch)) };
  }
  return node;
}
export function treeAdd(node: QNode, groupId: string, child: QNode): QNode {
  if (node.id === groupId && node.type === 'group') {
    return { ...node, children: [...node.children, child] };
  }
  if (node.type === 'group') {
    return { ...node, children: node.children.map((c) => treeAdd(c, groupId, child)) };
  }
  return node;
}
export function countConds(node: QNode): number {
  if (node.type !== 'group') {
    return 1;
  }
  return node.children.reduce((a, c) => a + countConds(c), 0);
}

/* ---------- evaluation ---------- */
export function condTerms(c: QCond): string[] {
  if (c.field !== 'content') {
    return [];
  }
  const out: string[] = [];
  c.words.filter(Boolean).forEach((w) => {
    if (isCapTok(w)) {
      const k = Caps.get(capTokId(w));
      if (k) {
        k.words.forEach((x) => out.push(x));
      }
    } else {
      out.push(w);
    }
  });
  return out;
}
export function treeCaps(node: QNode, out: string[] = []): string[] {
  if (node.type === 'group') {
    node.children.forEach((c) => treeCaps(c, out));
    return out;
  }
  if (node.field === 'content' && node.op !== 'none') {
    (node.words || []).forEach((w) => {
      if (isCapTok(w) && !out.includes(capTokId(w))) {
        out.push(capTokId(w));
      }
    });
  }
  return out;
}
export function allTerms(node: QNode, out: string[] = []): string[] {
  if (node.type === 'group') {
    node.children.forEach((c) => allTerms(c, out));
    return out;
  }
  if (node.field === 'content' && node.op !== 'none') {
    condTerms(node).forEach((w) => {
      if (!out.includes(w)) {
        out.push(w);
      }
    });
  }
  return out;
}
export function condIsEmpty(c: QCond): boolean {
  if (c.field === 'content') {
    return c.words.filter(Boolean).length === 0;
  }
  if (c.field === 'attachment') {
    return false;
  }
  if (c.field === 'date') {
    return !(c.from || c.to);
  }
  return c.values.length === 0;
}
function evalCond(c: QCond, rec: MatchRec): boolean {
  if (condIsEmpty(c)) {
    return true;
  }
  const hay = (
    c.fk
      ? stFieldHay(rec.msg, c.fk, rec.chat)
      : [rec.msg.text, rec.msg.vtText, rec.msg.fc && rec.msg.fc.text, rec.msg.stkText].filter(Boolean).join(' ')
  ).toLowerCase();
  switch (c.field) {
    case 'content': {
      /* a capsule is one item: it hits when ANY of its words is present */
      const has = (w: string) => (isCapTok(w) ? Caps.hit(capTokId(w), hay) : hay.includes(w.toLowerCase()));
      const ws = c.words.filter(Boolean);
      if (c.op === 'all' && !ws.some(isCapTok)) {
        return ws.every(has);
      }
      if (c.op === 'any' || c.op === 'all') {
        return ws.some(has);
      }
      if (c.op === 'none') {
        return !ws.some(has);
      }
      if (c.op === 'phrase') {
        return ws.some(has);
      }
      return true;
    }
    case 'sender': {
      const isHit = c.values.includes(rec.msg.sender);
      return c.op === 'isNot' ? !isHit : isHit;
    }
    case 'chat': {
      const isHit = c.values.includes(rec.chat.id);
      return c.op === 'isNot' ? !isHit : isHit;
    }
    case 'attachment': {
      const a = rec.msg.attach;
      if (c.op === 'hasAny') {
        return !!a;
      }
      if (c.op === 'hasNone') {
        return !a;
      }
      if (c.op === 'kindIs') {
        return !!a && a.kind === c.kind;
      }
      return true;
    }
    case 'language': {
      const l = rec.msg.lang || 'he';
      const isHit = c.values.includes(l);
      return c.op === 'isNot' ? !isHit : isHit;
    }
    case 'date':
      return true; // mock corpus has no absolute dates
    default:
      return true;
  }
}
export function evalNode(node: QNode, rec: MatchRec): boolean {
  if (node.type === 'cond') {
    return evalCond(node, rec);
  }
  const kids = node.children;
  if (kids.length === 0) {
    return true;
  }
  return node.op === 'AND' ? kids.every((k) => evalNode(k, rec)) : kids.some((k) => evalNode(k, rec));
}
/* ---------- expression string ---------- */
export function exprTokens(node: QNode, out: ExprTok[] = [], depth = 0): ExprTok[] {
  if (node.type === 'cond') {
    if (condIsEmpty(node)) {
      out.push({ t: '…', cls: 'ex-dim' });
      return out;
    }
    const f = FIELDS[node.field];
    if (node.field === 'content') {
      const join = node.op === 'all' ? ' AND ' : ' OR ';
      if (node.op === 'none') {
        out.push({ t: 'NOT', cls: 'ex-not' });
      }
      out.push({ t: '(', cls: 'ex-paren' });
      node.words.filter(Boolean).forEach((w, i) => {
        if (i) {
          out.push({ t: join.trim(), cls: 'ex-op' });
        }
        if (isCapTok(w)) {
          const k = Caps.get(capTokId(w));
          out.push({ t: '#' + (k ? k.name : '?'), cls: 'ex-term ex-cap' });
          return;
        }
        out.push({ t: node.op === 'phrase' ? `"${w}"` : w, cls: 'ex-term' });
      });
      out.push({ t: ')', cls: 'ex-paren' });
      return out;
    }
    const vals =
      node.field === 'sender'
        ? node.values.map((v) => D.P[v]?.name.split(' ')[0]).join('|')
        : node.field === 'chat'
          ? node.values.map((v) => D.chatById[v]?.title).join('|')
          : node.field === 'language'
            ? node.values.map((v) => LANGS[v]).join('|')
            : node.field === 'attachment'
              ? node.op === 'kindIs'
                ? KINDS[node.kind]
                : ''
              : '';
    if (node.op === 'isNot' || node.op === 'hasNone') {
      out.push({ t: 'NOT', cls: 'ex-not' });
    }
    out.push({ t: node.fk && NL_FIELDS[node.fk] ? NL_FIELDS[node.fk].label : f.label, cls: 'ex-field' });
    if (vals) {
      out.push({ t: ':', cls: 'ex-paren' });
      out.push({ t: vals, cls: 'ex-term' });
    }
    return out;
  }
  out.push({ t: '(', cls: 'ex-paren' });
  node.children.forEach((c, i) => {
    if (i) {
      out.push({ t: node.op, cls: 'ex-op' });
    }
    exprTokens(c, out, depth + 1);
  });
  out.push({ t: ')', cls: 'ex-paren' });
  return out;
}
/* ---------- multi-term highlight segments (one color per term) ---------- */
export function multiHighlight(text: string, terms: string[]): HlSeg[] {
  if (!text) {
    return [];
  }
  if (!terms || !terms.length) {
    return [{ t: text }];
  }
  const idx: { s: number; e: number; ti: number }[] = [];
  const lower = text.toLowerCase();
  terms.forEach((w, ti) => {
    const lw = (w || '').toLowerCase();
    if (!lw) {
      return;
    }
    indexesOf(lower, lw).forEach((i) => idx.push({ s: i, e: i + lw.length, ti }));
  });
  if (!idx.length) {
    return [{ t: text }];
  }
  idx.sort((a, b) => a.s - b.s || b.e - a.e);
  const merged = idx.reduce<typeof idx>((acc, m) => {
    if (m.s >= (acc.length ? acc[acc.length - 1].e : -1)) {
      acc.push(m);
    }
    return acc;
  }, []);
  const out: HlSeg[] = [];
  const pos = merged.reduce((at, m) => {
    if (m.s > at) {
      out.push({ t: text.slice(at, m.s) });
    }
    out.push({ t: text.slice(m.s, m.e), term: m.ti % 6 });
    return m.e;
  }, 0);
  if (pos < text.length) {
    out.push({ t: text.slice(pos) });
  }
  return out;
}
/* @שם_משתמש → messages from that person (spaces in the name become _) */
export const stPersonTok = (p: any): string => (p.baseName || p.name).trim().replace(/\s+/g, '_');
export function stPersonByTok(t: string): any {
  const s = String(t || '').toLowerCase();
  return (
    Object.values(D.P).find(
      (p: any) =>
        stPersonTok(p).toLowerCase() === s ||
        p.id === s ||
        (p.origBase && p.origBase.trim().replace(/\s+/g, '_').toLowerCase() === s),
    ) || null
  );
}
export const nlFieldOf = (k: string): string | null => {
  const s = String(k || '').toLowerCase();
  return Object.keys(NL_FIELDS).find((f) => NL_FIELDS[f].a.includes(s)) || null;
};
/* ":" under the caret (before the field's closing ":") → field suggestions */
export function fieldCtxAt(text: string, caret: number) {
  const m = /(^|\s):([^\s:]*)$/.exec((text || '').slice(0, caret));
  if (!m) {
    return null;
  }
  const start = m.index + m[1].length;
  const end = scanTo(text, caret, /[\s:]/);
  return { q: m[2], start, end };
}
/* caret inside the value of a :field: token → { fk, q, start, end } (start = value start) */
export function fieldValCtxAt(text: string, caret: number) {
  const m = /(^|\s):([^\s:]+):([^\s]*)$/.exec((text || '').slice(0, caret));
  if (!m) {
    return null;
  }
  const fk = nlFieldOf(m[2]);
  if (!fk) {
    return null;
  }
  const start = caret - m[3].length;
  const end = scanTo(text, caret, /\s/);
  return { fk, q: m[3], start, end };
}
/* value options for the fields that have a known vocabulary */
export function fieldValues(fk: string, chats: Chat[], q: string): any[] | null {
  const s = String(q || '')
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase();
  const all = fieldValueOptions(fk, chats);
  if (!all) {
    return null;
  }
  const out = s
    ? all
        .filter((o) => o.v.toLowerCase().includes(s) || (o.tokV || '').includes(s))
        .sort((a, b) => a.v.toLowerCase().indexOf(s) - b.v.toLowerCase().indexOf(s))
    : all.sort((a, b) => a.v.localeCompare(b.v, 'he'));
  return out.slice(0, 60);
}
function fieldValueOptions(fk: string, chats: Chat[]): any[] | null {
  if (fk === 'sender') {
    const seen = new Set<string>();
    chats.forEach((c) => c.days.forEach((d) => d.msgs.forEach((m) => seen.add(m.sender))));
    return [...seen]
      .map((id) => D.P[id])
      .filter(Boolean)
      .map((p) => ({ v: p.name, sub: p.phone || '', person: p, tokV: stPersonTok(p) }));
  } else if (fk === 'chat') {
    return chats.map((c) => ({ v: c.title, sub: c.app ? c.app.name : '', chat: c }));
  } else if (fk === 'kind') {
    const has = new Set<string>();
    chats.forEach((c) => c.days.forEach((d) => d.msgs.forEach((m) => m.attach && has.add(m.attach.kind))));
    return Object.keys(KINDS)
      .filter((k) => has.has(k))
      .map((k) => ({ v: KINDS[k], sub: k, tokV: k }));
  } else if (fk === 'fname') {
    const out: any[] = [];
    const seen = new Set<string>();
    chats.forEach((c) =>
      c.days.forEach((d) =>
        d.msgs.forEach((m) => {
          if (m.attach && m.attach.name && !seen.has(m.attach.name)) {
            seen.add(m.attach.name);
            out.push({ v: m.attach.name, sub: c.title });
          }
        }),
      ),
    );
    return out;
  }
  return null;
}
export function fieldSuggest(q: string): string[] {
  const s = String(q || '').toLowerCase();
  return Object.keys(NL_FIELDS).filter(
    (f) =>
      !s || NL_FIELDS[f].label.toLowerCase().includes(s) || NL_FIELDS[f].a.some((a) => a.toLowerCase().startsWith(s)),
  );
}
function nlFieldTok(w: string) {
  const m = /^:([^\s:]+):(.+)$/.exec(w);
  if (!m) {
    return null;
  }
  const fk = nlFieldOf(m[1]);
  if (!fk) {
    return null;
  }
  const v = m[2]
    .replace(/^["“”']+|["“”']+$/g, '')
    .replace(/_/g, ' ')
    .trim();
  return v ? { fk, v } : null;
}
/* the text a field term is matched against; no field ("core") = message body + file content + transcript only */
export function stFieldHay(m: Message, fk: string, chat?: Chat): string {
  switch (fk) {
    case 'text':
      return m.text || '';
    case 'fc':
      return [m.fc && m.fc.text, m.vtText].filter(Boolean).join(' ');
    case 'sender': {
      const p: any = D.P[m.sender];
      return p ? [p.name, p.baseName, p.origBase].filter(Boolean).join(' ') : '';
    }
    case 'chat':
      return (chat && chat.title) || '';
    case 'fname':
      return (m.attach && m.attach.name) || '';
    case 'kind':
      return m.attach
        ? m.attach.kind + ' ' + (KINDS[m.attach.kind] || '') + (m.attach.voice ? ' קולית voice' : '')
        : '';
    default:
      return [m.text, m.vtText, m.fc && m.fc.text].filter(Boolean).join(' ');
  }
}
function nlKind(w: string): string {
  if (nlFieldTok(w)) {
    return 'field';
  }
  if (/^@[^\s@]+$/.test(w) && stPersonByTok(w.slice(1))) {
    return 'from';
  }
  if (/^#[^\s#]+$/.test(w) && Caps.byName(w.slice(1))) {
    return 'cap';
  }
  const s = w.replace(/^["“”'(]+|["“”',.!?)]+$/g, '').toLowerCase();
  if (NL_OR.includes(s)) {
    return 'or';
  }
  if (NL_AND.includes(s)) {
    return 'and';
  }
  if (NL_NOT.includes(s)) {
    return 'not';
  }
  return 'word';
}
/* tokens keep the raw text (for the highlighted overlay); pos/neg are the parsed terms */
export function parseNL(text: string): NlParse {
  const tokens = String(text || '')
    .split(/(\s+)/)
    .filter((p) => p !== '')
    .map((p) => (/^\s+$/.test(p) ? { t: p, kind: 'sp' } : { t: p, kind: nlKind(p) }));
  /* an operator only counts as an operator between two terms */
  const real = tokens.filter((k) => k.kind !== 'sp');
  const isW = (k: any) => k && (k.kind === 'word' || k.kind === 'cap' || k.kind === 'from' || k.kind === 'field');
  real.forEach((k, i) => {
    if (isW(k)) {
      return;
    }
    const prev = real[i - 1],
      next = real[i + 1];
    const isNoNext = !isW(next) || (k.kind === 'not' && next.kind === 'cap');
    const isPrevBad = !isW(prev);
    if (k.kind === 'not' ? isNoNext : isPrevBad || isNoNext) {
      k.kind = 'word';
    }
  });
  /* terms keep the connector that preceded them: “א או ב וגם ג” → א OR (ב AND ג) */
  const terms: NlTerm[] = [];
  const st: { conn: string | null; isNeg: boolean; cur: string[] } = { conn: null, isNeg: false, cur: [] };
  const push = (t: any) => {
    terms.push({ ...t, conn: terms.length ? st.conn || 'and' : null, neg: st.isNeg, miss: false });
    st.conn = null;
    st.isNeg = false;
  };
  const flush = () => {
    const w = st.cur.join(' ').trim();
    st.cur = [];
    if (w) {
      push({ w });
    }
  };
  tokens.forEach((k) => {
    if (k.kind === 'sp') {
      return;
    }
    if (k.kind === 'word') {
      st.cur.push(k.t);
      return;
    }
    if (k.kind === 'field') {
      flush();
      const f = nlFieldTok(k.t)!;
      push({ w: f.v, fk: f.fk });
      return;
    }
    if (k.kind === 'from') {
      flush();
      const p = stPersonByTok(k.t.slice(1));
      push({ w: p.name, from: p.id });
      return;
    }
    if (k.kind === 'cap') {
      flush();
      const c = Caps.byName(k.t.slice(1))!;
      const isNf = st.isNeg;
      st.isNeg = false;
      push({ w: c.name, cap: c.id });
      if (isNf) {
        terms[terms.length - 1].neg = false;
      }
      return;
    }
    flush();
    if (k.kind === 'not') {
      st.isNeg = true;
    } else {
      st.conn = k.kind;
    }
  });
  flush();
  const live = terms.filter((t) => !t.miss);
  const groups: NlTerm[][] = [];
  live.forEach((t) => {
    if (!groups.length || t.conn === 'or') {
      groups.push([t]);
    } else {
      groups[groups.length - 1].push(t);
    }
  });
  const pos: string[] = [];
  live
    .filter((t) => !t.neg && !t.from && (!t.fk || ['text', 'fc', 'fname'].includes(t.fk)))
    .forEach((t) => {
      if (t.cap) {
        Caps.get(t.cap)!.words.forEach((w) => pos.push(w));
      } else {
        pos.push(t.w);
      }
    });
  const neg = live.filter((t) => t.neg && !t.from && !t.fk).map((t) => t.w);
  const fields = terms.filter((t) => t.fk);
  /* snippet source: only the fields the user scoped to (null = anywhere) */
  const SRC: Record<string, string[]> = { text: ['text'], fc: ['vt', 'fc'] };
  const scoped = live.some((t) => !t.neg && !t.fk && !t.from)
    ? []
    : [...new Set(fields.filter((t) => !t.neg && SRC[t.fk!]).flatMap((t) => SRC[t.fk!]))];
  const srcs: string[] | null = scoped.length ? scoped : null;
  const caps = terms.filter((t) => t.cap).map((t) => t.cap!);
  const from = [...new Set(terms.filter((t) => t.from).map((t) => t.from!))];
  const isMiss = terms.some((t) => t.miss);
  const ops = tokens
    .filter((k) => k.kind !== 'sp' && k.kind !== 'word' && k.kind !== 'cap' && k.kind !== 'from' && k.kind !== 'field')
    .map((k) => k.kind);
  const op = live.some((t) => t.conn === 'or') ? 'OR' : live.filter((t) => !t.neg).length > 1 ? 'AND' : null;
  return {
    tokens,
    terms,
    groups,
    pos,
    neg,
    caps,
    from,
    miss: isMiss,
    op,
    ops,
    fields,
    srcs,
    has: ops.length > 0 || caps.length > 0 || from.length > 0 || fields.length > 0,
  };
}
export function nlMatchMsg(m: Message, p: NlParse, chat?: Chat): boolean {
  const h = stFieldHay(m, 'core').toLowerCase();
  const hit = (t: NlTerm) => {
    if (t.from) {
      return (m.sender === t.from) !== !!t.neg;
    }
    if (t.fk) {
      const isInIt = stFieldHay(m, t.fk, chat).toLowerCase().includes(t.w.toLowerCase());
      return t.neg ? !isInIt : isInIt;
    }
    if (t.cap) {
      return Caps.hit(t.cap, h);
    }
    const isInIt = h.includes(t.w.toLowerCase());
    return t.neg ? !isInIt : isInIt;
  };
  if (!p.groups || !p.groups.length) {
    return true;
  }
  return p.groups.some((g) => g.every(hit));
}
export function nlMatch(hay: string, p: NlParse): boolean {
  const h = (hay || '').toLowerCase();
  const hit = (t: NlTerm) => {
    if (t.from || t.fk) {
      return true;
    }
    if (t.cap) {
      return Caps.hit(t.cap, h);
    }
    const isInIt = h.includes(t.w.toLowerCase());
    return t.neg ? !isInIt : isInIt;
  };
  if (!p.groups || !p.groups.length) {
    return true;
  }
  return p.groups.some((g) => g.every(hit));
}

/* ---------- running a query outside the builder ---------- */
/** a plain text search, expressed as a complex query so results/nav behave the same */
export function textQuery(text: string, appId: string): Query {
  const p = parseNL(text);
  const mk = (t: NlTerm): QNode =>
    t.from
      ? Object.assign(newCond('sender'), { op: t.neg ? 'isNot' : 'isOneOf', values: [t.from] })
      : Object.assign(newCond('content'), {
          op: t.neg ? 'none' : 'all',
          words: [t.cap ? CAP_PREFIX + t.cap : t.w],
          fk: t.fk || 'core',
        });
  const grp = (g: NlTerm[]): QNode => {
    if (g.length === 1) {
      return mk(g[0]);
    }
    const a = newGroup('AND');
    a.children = g.map(mk);
    return a;
  };
  const gs = (p.groups || []).filter((g) => g.length);
  const one = gs.length === 1 ? grp(gs[0]) : null;
  const tree: QGroup = !gs.length
    ? Object.assign(newGroup('AND'), {
        children: [Object.assign(newCond('content'), { op: 'all', words: [text.trim()], fk: 'core' })],
      })
    : one
      ? one.type === 'group'
        ? one
        : Object.assign(newGroup('AND'), { children: [one] })
      : Object.assign(newGroup('OR'), { children: gs.map(grp) });
  return { appId: appId || 'all', contacts: [], rooms: [], tree, name: '', plain: text.trim() };
}
export function defaultQuery(appId: string): Query {
  const g = newGroup('AND');
  g.children = [Object.assign(newCond('content'), { op: 'all', words: [] })];
  return { appId: appId && appId !== 'all' ? appId : 'wm', contacts: [], rooms: [], tree: g, name: '' };
}
export function queryScope(q: Query): Chat[] {
  const appChats = D.chats.filter((c) => appHas(q.appId || 'all', c.appId));
  return q.rooms && q.rooms.length ? appChats.filter((c) => q.rooms.includes(c.id)) : appChats;
}
export function runQuery(q: Query): RanQuery {
  const terms = allTerms(q.tree);
  const results: MatchRec[] = [];
  queryScope(q).forEach((c) =>
    c.days.forEach((d) =>
      d.msgs.forEach((m, i) => {
        if (q.contacts && q.contacts.length && !q.contacts.includes(m.sender)) {
          return;
        }
        const rec: MatchRec = { chat: c, day: d, msg: m, before: d.msgs[i - 1] || null, after: d.msgs[i + 1] || null };
        if (evalNode(q.tree, rec)) {
          results.push(rec);
        }
      }),
    ),
  );
  return { results, terms, caps: treeCaps(q.tree), at: Date.now() };
}
/** which of the query terms actually appear in this message */
export function hitTerms(rec: MatchRec, terms: string[]): string[] {
  const hay = [rec.msg.text, rec.msg.vtText, rec.msg.fc && rec.msg.fc.text, rec.msg.stkText]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return (terms || []).filter((t) => t && hay.includes(t.toLowerCase()));
}
/** one entry per chat: count, first match, latest match */
export function groupByChat(results: MatchRec[]): ChatGroup[] {
  const m = new Map<string, { chat: Chat; rows: MatchRec[] }>();
  results.forEach((r) => {
    if (!m.has(r.chat.id)) {
      m.set(r.chat.id, { chat: r.chat, rows: [] });
    }
    m.get(r.chat.id)!.rows.push(r);
  });
  return [...m.values()]
    .map((g) => ({ ...g, n: g.rows.length, first: g.rows[0], last: g.rows[g.rows.length - 1] }))
    .sort((a, b) => b.n - a.n);
}
/** short snippet centred on the first matching term */
export function snipAround(text: string, terms: string[], len = 96): string {
  const t = text || '';
  if (!terms || !terms.length) {
    return t.slice(0, len);
  }
  const lower = t.toLowerCase();
  const at = terms.reduce((best, w) => {
    const i = lower.indexOf((w || '').toLowerCase());
    return i !== -1 && (best === -1 || i < best) ? i : best;
  }, -1);
  if (at <= 30) {
    return t.slice(0, len);
  }
  return '…' + t.slice(at - 24, at - 24 + len);
}

/* ---------- shareable query link ---------- */
export function stCopy(text: string): void {
  try {
    const t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(t);
    t.select();
    document.execCommand('copy');
    t.remove();
  } catch {
    /* ignore */
  }
  try {
    navigator.clipboard && navigator.clipboard.writeText(text).catch(() => {});
  } catch {
    /* ignore */
  }
}
export const stShareUrl = () => location.href;
export function encodeQuery(q: Query, ui?: any): string {
  try {
    const j = JSON.stringify({
      a: q.appId,
      c: q.contacts,
      r: q.rooms,
      t: q.tree,
      n: q.name || '',
      f: (ui && ui.filters) || null,
      m: (ui && ui.modes) || null,
      s: (ui && ui.sort) || null,
    });
    return btoa(unescape(encodeURIComponent(j))).replace(/=+$/, '');
  } catch {
    return '';
  }
}
export function decodeQuery(s: string): Query | null {
  try {
    const o = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
    if (!o || !o.t) {
      return null;
    }
    return {
      appId: o.a,
      contacts: o.c || [],
      rooms: o.r || [],
      tree: o.t,
      name: o.n || '',
      _ui: { filters: o.f || null, modes: o.m || null, sort: o.s || null },
    };
  } catch {
    return null;
  }
}
export function readQueryHash(): Query | null {
  const m = /[#&]q=([^&]+)/.exec(location.hash || '');
  return m ? decodeQuery(m[1]) : null;
}
export function writeQueryHash(q: Query | null, ui?: any): void {
  try {
    const rest = (location.hash || '')
      .replace(/^#/, '')
      .split('&')
      .filter((p) => p && !/^q=/.test(p));
    const parts = (q ? ['q=' + encodeQuery(q, ui)] : []).concat(rest);
    history.replaceState(null, '', location.pathname + location.search + (parts.length ? '#' + parts.join('&') : ''));
  } catch {
    /* ignore */
  }
}
