import { signal } from '@angular/core';
import { readLocalStorage, writeLocalStorage } from './local-storage.util';
import { ChatSummary, Person } from '../types/chat.types';
import { NicknameRecord, NicknamePeopleSource } from '../types/nickname.types';
import { DAY, GROUP, STORAGE_KEY, SHOW_STORAGE_KEY, ME } from '../consts/nickname.consts';

/**
 * Nicknames — shared per nickname-group, keyed by unified personId.
 * The group server is simulated with localStorage (as in the prototype).
 * Applying a nickname rewrites the person's display fields in place, so every
 * view that renders `person.name` picks it up on the next change detection.
 */
/* nickname records and the show/hide switch, loaded by init() */
const state: { map: Record<string, NicknameRecord>; isShow: boolean } = { map: {}, isShow: true };
/* where the people to rename live (the people and users stores), set by init() */
const source: NicknamePeopleSource = { all: () => [], byId: () => [] };
const subs = new Set<() => void>();
const pad = (value: number) => String(value).padStart(2, '0');

const capture = (person: any) => {
  if (person._isOriginalCaptured) {
    return;
  }
  person._isOriginalCaptured = true;
  person.originalBaseName = person.baseName || person.name;
  person.originalName = person.name;
  person._hadBase = !!person.baseName;
  if (!person.letter) {
    const letters = (person.originalBaseName || '').replace(/[^\p{L}\p{N}]/gu, '');
    person.letter = letters[0] || '?';
  }
};
/** Shows or hides the person's nickname, in place. */
const applyTo = (person: any) => {
  const nicknameRecord = state.map[person.id];
  capture(person);
  if (state.isShow && nicknameRecord) {
    person.nickname = nicknameRecord.nickname;
    person.baseName = nicknameRecord.nickname;
    /* the same "name (handle)" form the server gives the original name */
    const handle = person.original_id || person.id;
    person.name = person._hadBase ? '⁨' + nicknameRecord.nickname + '⁩ (⁦' + handle + '⁩)' : nicknameRecord.nickname;
  } else {
    person.nickname = null;
    person.name = person.originalName;
    if (person._hadBase) {
      person.baseName = person.originalBaseName;
    } else {
      delete person.baseName;
    }
  }
};
const applyOne = (id: string) => source.byId(id).forEach(applyTo);
const applyAll = () => source.all().forEach(applyTo);
const emit = () => {
  Nickname.version.update((version) => version + 1);
  subs.forEach((subtitle) => subtitle());
};
const commit = (id: string) => {
  writeLocalStorage(STORAGE_KEY, state.map);
  applyOne(id);
  emit();
};

export const Nickname = {
  version: signal(0),
  group: GROUP,
  me: ME,
  inGroup: true,
  get show() {
    return state.isShow;
  },
  /** `peopleSource` lists the person objects to rename (one id may have several: a person and a user). */
  init(peopleSource: NicknamePeopleSource) {
    source.all = peopleSource.all;
    source.byId = peopleSource.byId;
    const now = Date.now();
    const SEED: Record<string, NicknameRecord> = {
      avi: { nickname: 'אבי הקבלן', setBy: 'a_ha', setAt: now - 3 * DAY },
      dmitri: { nickname: 'דימה חלקים', setBy: 'a_mi', setAt: now - 9 * DAY },
    };
    const stored = readLocalStorage<Record<string, NicknameRecord> | null>(STORAGE_KEY, null);
    if (!stored) {
      state.map = {};
      Object.keys(SEED).forEach((id) => {
        if (source.byId(id).length) {
          state.map[id] = SEED[id];
        }
      });
      writeLocalStorage(STORAGE_KEY, state.map);
    } else {
      state.map = stored;
    }
    state.isShow = readLocalStorage<boolean>(SHOW_STORAGE_KEY, true as boolean) !== false;
    applyAll();
  },
  setShow(isVisible: boolean) {
    state.isShow = !!isVisible;
    writeLocalStorage(SHOW_STORAGE_KEY, state.isShow);
    applyAll();
    emit();
  },
  record: (id: string): NicknameRecord | null => state.map[id] || null,
  has: (id: string) => !!state.map[id],
  /** Applies the current nicknames to people just loaded. */
  applyTo,
  originalName: (id: string): string => {
    const person: any = source.byId(id)[0];
    return person ? person.originalBaseName || person.baseName || person.name : id;
  },
  originalFullName: (id: string): string => {
    const person: any = source.byId(id)[0];
    return person ? person.originalName || person.name : id;
  },
  member: (analystId: string) =>
    GROUP.members.find((member) => member.id === analystId) || { id: analystId, name: 'חבר צוות', color: '#8696a0' },
  set(id: string, nickname: string): NicknameRecord | null {
    nickname = String(nickname || '').trim();
    if (!nickname || nickname === Nickname.originalName(id)) {
      return Nickname.remove(id);
    }
    state.map[id] = { nickname: nickname, setBy: ME.id, setAt: Date.now() };
    commit(id);
    return state.map[id];
  },
  remove(id: string): NicknameRecord | null {
    const nicknameRecord = state.map[id] || null;
    delete state.map[id];
    commit(id);
    return nicknameRecord;
  },
  restore(id: string, nicknameRecord: NicknameRecord | null) {
    if (!nicknameRecord) {
      return;
    }
    state.map[id] = nicknameRecord;
    commit(id);
  },
  isTaken: (id: string, nickname: string) =>
    Object.keys(state.map).find(
      (otherId) => otherId !== id && state.map[otherId].nickname.trim() === String(nickname).trim(),
    ) || null,
  when(timestamp: number): string {
    const elapsed = Date.now() - timestamp,
      date = new Date(timestamp),
      today = new Date();
    today.setHours(0, 0, 0, 0);
    if (elapsed < 36e5) {
      return 'לפני ' + Math.max(1, Math.round(elapsed / 6e4)) + ' דק׳';
    }
    if (timestamp >= today.getTime()) {
      return 'היום ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
    }
    const days = Math.ceil((today.getTime() - timestamp) / DAY);
    if (days <= 1) {
      return 'אתמול';
    }
    if (days <= 7) {
      return 'לפני ' + days + ' ימים';
    }
    return pad(date.getDate()) + '.' + pad(date.getMonth() + 1) + '.' + String(date.getFullYear()).slice(2);
  },
  dmPeer: (chat: ChatSummary | null): string | null =>
    chat && chat.type === 'dm'
      ? chat.participants.find((participant) => participant !== (chat.owner || 'noam')) || null
      : null,
  subscribe(callback: () => void) {
    subs.add(callback);
    return () => subs.delete(callback);
  },
};

/** nickname shown for this person? (only inside a nickname group) */
export const nicknameOn = (id: string) => Nickname.inGroup && Nickname.has(id);
