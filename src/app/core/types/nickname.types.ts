import { Person } from './chat.types';

export type NicknameRecord = { nickname: string; setBy: string; setAt: number };

/** The person objects nicknames rewrite: every one loaded, and those with an id (a person and a user may share one). */
export type NicknamePeopleSource = { all: () => Person[]; byId: (id: string) => Person[] };
