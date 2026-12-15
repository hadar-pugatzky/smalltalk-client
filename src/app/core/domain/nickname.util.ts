import { signal } from '@angular/core';
import { D, readLS, writeLS } from '../data/corpus.db';
import { Chat, Person } from '../types/corpus.types';
import { NickRecord } from '../types/nickname.types';
import { DAY, GROUP, LS, LSS, ME } from '../consts/nickname.consts';

/**
 * Nicknames — shared per nickname-group, keyed by unified personId.
 * The group server is simulated with localStorage (as in the prototype).
 * Applying a nickname rewrites the person's display fields in place, so every
 * view that renders `person.name` picks it up on the next change detection.
 */
/* nickname records and the show/hide switch, loaded by init() */
const st: { map: Record<string, NickRecord>; isShow: boolean } = { map: {}, isShow: true };
const subs = new Set<() => void>();
const pad = (n: number) => String(n).padStart(2, '0');

const people = (id: string): Person[] => [D.P[id], D.subjectById[id]].filter(Boolean) as Person[];
const capture = (p: any) => {
  if (p._nk) {
    return;
  }
  p._nk = 1;
  p.origBase = p.baseName || p.name;
  p.origName = p.name;
  p._hadBase = !!p.baseName;
  if (!p.letter) {
    const s = (p.origBase || '').replace(/[^\p{L}\p{N}]/gu, '');
    p.letter = s[0] || '?';
  }
};
const applyOne = (id: string) => {
  const r = st.map[id];
  people(id).forEach((p: any) => {
    capture(p);
    if (st.isShow && r) {
      p.nick = r.nickname;
      p.baseName = r.nickname;
      p.name = p._hadBase ? '⁨' + r.nickname + '⁩ (⁦' + id + '⁩)' : r.nickname;
    } else {
      p.nick = null;
      p.name = p.origName;
      if (p._hadBase) {
        p.baseName = p.origBase;
      } else {
        delete p.baseName;
      }
    }
  });
};
const applyAll = () => {
  Object.keys(D.P).forEach(applyOne);
  D.subjects.forEach((s) => applyOne(s.id));
};
const emit = () => {
  Nick.version.update((v) => v + 1);
  subs.forEach((f) => f());
};
const commit = (id: string) => {
  writeLS(LS, st.map);
  applyOne(id);
  emit();
};

export const Nick = {
  version: signal(0),
  group: GROUP,
  me: ME,
  inGroup: true,
  get show() {
    return st.isShow;
  },
  init() {
    const now = Date.now();
    const SEED: Record<string, NickRecord> = {
      avi: { nickname: 'אבי הקבלן', setBy: 'a_ha', setAt: now - 3 * DAY },
      dmitri: { nickname: 'דימה חלקים', setBy: 'a_mi', setAt: now - 9 * DAY },
    };
    const stored = readLS<Record<string, NickRecord> | null>(LS, null);
    if (!stored) {
      st.map = {};
      Object.keys(SEED).forEach((k) => {
        if (D.P[k]) {
          st.map[k] = SEED[k];
        }
      });
      writeLS(LS, st.map);
    } else {
      st.map = stored;
    }
    st.isShow = readLS<boolean>(LSS, true as boolean) !== false;
    applyAll();
  },
  setShow(v: boolean) {
    st.isShow = !!v;
    writeLS(LSS, st.isShow);
    applyAll();
    emit();
  },
  rec: (id: string): NickRecord | null => st.map[id] || null,
  has: (id: string) => !!st.map[id],
  orig: (id: string): string => {
    const p: any = D.P[id] || D.subjectById[id];
    return p ? p.origBase || p.baseName || p.name : id;
  },
  origFull: (id: string): string => {
    const p: any = D.P[id] || D.subjectById[id];
    return p ? p.origName || p.name : id;
  },
  member: (aid: string) => GROUP.members.find((m) => m.id === aid) || { id: aid, name: 'חבר צוות', color: '#8696a0' },
  set(id: string, nick: string): NickRecord | null {
    nick = String(nick || '').trim();
    if (!nick || nick === Nick.orig(id)) {
      return Nick.remove(id);
    }
    st.map[id] = { nickname: nick, setBy: ME.id, setAt: Date.now() };
    commit(id);
    return st.map[id];
  },
  remove(id: string): NickRecord | null {
    const prev = st.map[id] || null;
    delete st.map[id];
    commit(id);
    return prev;
  },
  restore(id: string, rec: NickRecord | null) {
    if (!rec) {
      return;
    }
    st.map[id] = rec;
    commit(id);
  },
  dup: (id: string, nick: string) =>
    Object.keys(st.map).find((k) => k !== id && st.map[k].nickname.trim() === String(nick).trim()) || null,
  when(ts: number): string {
    const d = Date.now() - ts,
      dt = new Date(ts),
      t0 = new Date();
    t0.setHours(0, 0, 0, 0);
    if (d < 36e5) {
      return 'לפני ' + Math.max(1, Math.round(d / 6e4)) + ' דק׳';
    }
    if (ts >= t0.getTime()) {
      return 'היום ' + pad(dt.getHours()) + ':' + pad(dt.getMinutes());
    }
    const n = Math.ceil((t0.getTime() - ts) / DAY);
    if (n <= 1) {
      return 'אתמול';
    }
    if (n <= 7) {
      return 'לפני ' + n + ' ימים';
    }
    return pad(dt.getDate()) + '.' + pad(dt.getMonth() + 1) + '.' + String(dt.getFullYear()).slice(2);
  },
  dmPeer: (chat: Chat | null): string | null =>
    chat && chat.type === 'dm' ? chat.participants.find((p) => p !== (chat.owner || 'noam')) || null : null,
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => subs.delete(fn);
  },
};

/** nickname shown for this person? (only inside a nickname group) */
export const nkOn = (id: string) => Nick.inGroup && Nick.has(id);
