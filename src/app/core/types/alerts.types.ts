import { Message } from './chat.types';

/** A message that matched one of the user's alert rules, as `GET /alert` returns it. */
export type AlertDto = {
  _id: string;
  /** `…/chatroom/<chatroom id>` */
  url: string;
  /** emails of the users who marked it read */
  readBy: string[];
  alertRuleName: string;
  createdAt: string;
};

export type Alert = {
  id: string;
  ruleName: string;
  chatId: string;
  createdAt: string;
  isSeen: boolean;
};

/** The message that caused an alert, and the rule's words in it. */
export type AlertMatch = { message: Message; matchedWords: string[] };

/** By alert id: missing while it is looked for, `null` when it was not found (the rule or the message is gone). */
export type AlertMatches = Record<string, AlertMatch | null>;

export type AlertSortKey = 'alert' | 'user' | 'app' | 'chat' | 'time';

export type AlertSort = { key: AlertSortKey; isDescending: boolean };
