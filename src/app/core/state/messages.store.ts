import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { ChatroomService } from '../services/chatroom.service';
import { ChatDay, Message, MessagePageCursor } from '../types/chat.types';
import { PeopleStore } from './people.store';

/** The loaded part of one chat: consecutive pages, in local days, oldest first. */
type Thread = { ownerId: string | null; days: ChatDay[]; hasOlder: boolean; hasNewer: boolean; isLoading: boolean };

const EMPTY_DAYS: ChatDay[] = [];

/** Two runs of days, `older` first; a day split between them becomes one. */
function joinDays(older: ChatDay[], newer: ChatDay[]): ChatDay[] {
  const lastOlder = older[older.length - 1];
  const [firstNewer, ...restNewer] = newer;
  if (!lastOlder || !firstNewer || lastOlder.iso !== firstNewer.iso) {
    return [...older, ...newer];
  }
  return [...older.slice(0, -1), { ...lastOlder, msgs: [...lastOlder.msgs, ...firstNewer.msgs] }, ...restNewer];
}

const firstMessageId = (days: ChatDay[]): string | undefined => days[0]?.msgs[0]?.id;

const lastMessageId = (days: ChatDay[]): string | undefined => {
  const lastDay = days[days.length - 1];
  return lastDay?.msgs[lastDay.msgs.length - 1]?.id;
};

/** The messages of the chats the user opened (`GET /chatroom/:id/messages`), loaded a page at a time. */
export const MessagesStore = signalStore(
  { providedIn: 'root' },
  withState<{ threads: Record<string, Thread> }>({ threads: {} }),
  withMethods((store, chatroomService = inject(ChatroomService), peopleStore = inject(PeopleStore)) => {
    const setThread = (chatId: string, thread: Thread): void =>
      patchState(store, { threads: { ...store.threads(), [chatId]: thread } });

    /** Reads a page and hands it to `apply`; drops it when the chat was re-opened for another owner meanwhile. */
    const readPage = async (
      chatId: string,
      ownerId: string | null,
      cursor: MessagePageCursor,
      apply: (thread: Thread | undefined, days: ChatDay[], hasOlder: boolean, hasNewer: boolean) => Thread,
    ): Promise<void> => {
      try {
        const page = await firstValueFrom(chatroomService.messages(chatId, ownerId, cursor));
        const current = store.threads()[chatId];
        if (current && current.ownerId !== ownerId) {
          return;
        }
        peopleStore.upsert(page.people);
        setThread(chatId, apply(current, page.days, page.hasOlder, page.hasNewer));
      } catch {
        /* keep what is shown; the next scroll or open tries again */
        const current = store.threads()[chatId];
        if (current && current.ownerId === ownerId) {
          setThread(chatId, { ...current, isLoading: false });
        }
      }
    };

    const find = (chatId: string, messageId: string): { day: ChatDay; message: Message } | null => {
      const days = store.threads()[chatId]?.days ?? EMPTY_DAYS;
      return days.reduce<{ day: ChatDay; message: Message } | null>((found, day) => {
        if (found) {
          return found;
        }
        const message = day.msgs.find((candidate) => candidate.id === messageId);
        return message ? { day, message } : null;
      }, null);
    };

    return {
      days(chatId: string): ChatDay[] {
        return store.threads()[chatId]?.days ?? EMPTY_DAYS;
      },
      hasOlder(chatId: string): boolean {
        return store.threads()[chatId]?.hasOlder ?? false;
      },
      hasNewer(chatId: string): boolean {
        return store.threads()[chatId]?.hasNewer ?? false;
      },
      isLoading(chatId: string): boolean {
        return store.threads()[chatId]?.isLoading ?? false;
      },
      find,
      /**
       * Shows the newest page, or the page around a message. Keeps what is loaded when the owner is the same and the
       * message (if any) is already there; a different owner drops the chat's pages (`dir` depends on it).
       */
      async open(chatId: string, ownerId: string | null, aroundMessageId?: string): Promise<void> {
        const current = store.threads()[chatId];
        const isSameOwner = !!current && current.ownerId === ownerId && (current.isLoading || current.days.length > 0);
        if (isSameOwner && (!aroundMessageId || find(chatId, aroundMessageId))) {
          return;
        }
        setThread(chatId, { ownerId, days: EMPTY_DAYS, hasOlder: false, hasNewer: false, isLoading: true });
        await readPage(
          chatId,
          ownerId,
          aroundMessageId ? { around: aroundMessageId } : {},
          (_current, days, hasOlder, hasNewer) => ({ ownerId, days, hasOlder, hasNewer, isLoading: false }),
        );
      },
      async loadOlder(chatId: string): Promise<void> {
        const current = store.threads()[chatId];
        const before = current && firstMessageId(current.days);
        if (!current || !before || !current.hasOlder || current.isLoading) {
          return;
        }
        setThread(chatId, { ...current, isLoading: true });
        await readPage(chatId, current.ownerId, { before }, (latest, days, hasOlder) => ({
          ...(latest ?? current),
          days: joinDays(days, (latest ?? current).days),
          hasOlder,
          isLoading: false,
        }));
      },
      async loadNewer(chatId: string): Promise<void> {
        const current = store.threads()[chatId];
        const after = current && lastMessageId(current.days);
        if (!current || !after || !current.hasNewer || current.isLoading) {
          return;
        }
        setThread(chatId, { ...current, isLoading: true });
        await readPage(chatId, current.ownerId, { after }, (latest, days, _hasOlder, hasNewer) => ({
          ...(latest ?? current),
          days: joinDays((latest ?? current).days, days),
          hasNewer,
          isLoading: false,
        }));
      },
    };
  }),
);
