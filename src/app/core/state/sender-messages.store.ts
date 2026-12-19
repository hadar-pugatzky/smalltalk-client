import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { SENDER_MESSAGES_PAGE_SIZE } from '../consts/sender-messages.consts';
import { toDays } from '../domain/api-shape.util';
import { SenderMessagesService } from '../services/sender-messages.service';
import { DateRange } from '../types/chat.types';
import { SenderMessage, UserMessagesDto } from '../types/sender-messages.types';

type SenderMessagesState = {
  /** message totals by sender, for the picked user and range */
  counts: Record<string, number>;
  scopeKey: string;
  /** the opened sender's messages, newest first */
  senderId: string | null;
  messages: SenderMessage[];
  isLoading: boolean;
};

/** The people found by the chats search: how much each wrote to the picked user, and the messages of the opened one. */
export const SenderMessagesStore = signalStore(
  { providedIn: 'root' },
  withState<SenderMessagesState>({ counts: {}, scopeKey: '', senderId: null, messages: [], isLoading: false }),
  withMethods((store, senderMessagesService = inject(SenderMessagesService)) => {
    /** totals already asked for in this scope */
    const asked = new Set<string>();

    const toSenderMessages = (page: UserMessagesDto, subjectId: string): SenderMessage[] =>
      page.data.flatMap((dto) =>
        toDays([dto], subjectId).map(({ date, iso, msgs }) => ({
          chatId: dto.to.chat_room_id,
          day: { date, iso },
          message: msgs[0],
        })),
      );

    const enterScope = (subjectId: string, range: DateRange): string => {
      const scopeKey = JSON.stringify([subjectId, range.from, range.to]);
      if (scopeKey !== store.scopeKey()) {
        asked.clear();
        patchState(store, { scopeKey, counts: {}, senderId: null, messages: [], isLoading: false });
      }
      return scopeKey;
    };

    return {
      /** Loads the totals not known yet. */
      loadCounts(senderIds: string[], subjectId: string, range: DateRange): void {
        const scopeKey = enterScope(subjectId, range);
        senderIds
          .filter((id) => !asked.has(id))
          .forEach((id) => {
            asked.add(id);
            firstValueFrom(senderMessagesService.page(id, subjectId, range, 0, 1))
              .then(({ count }) => {
                if (store.scopeKey() === scopeKey) {
                  patchState(store, { counts: { ...store.counts(), [id]: count.messages } });
                }
              })
              .catch(() => asked.delete(id));
          });
      },
      /** Opens a sender: their newest messages, then the rest page by page. */
      async open(senderId: string, subjectId: string, range: DateRange): Promise<void> {
        const scopeKey = enterScope(subjectId, range);
        patchState(store, { senderId, messages: [], isLoading: true });
        const isCurrent = (): boolean => store.scopeKey() === scopeKey && store.senderId() === senderId;
        const loadFrom = async (skip: number): Promise<void> => {
          const page = await firstValueFrom(
            senderMessagesService.page(senderId, subjectId, range, skip, SENDER_MESSAGES_PAGE_SIZE),
          );
          if (!isCurrent()) {
            return;
          }
          patchState(store, {
            messages: [...store.messages(), ...toSenderMessages(page, subjectId)],
            counts: { ...store.counts(), [senderId]: page.count.messages },
            isLoading: false,
          });
          if (page.data.length === SENDER_MESSAGES_PAGE_SIZE) {
            await loadFrom(skip + SENDER_MESSAGES_PAGE_SIZE);
          }
        };
        await loadFrom(0).catch(() => {
          if (isCurrent()) {
            patchState(store, { isLoading: false });
          }
        });
      },
      close(): void {
        patchState(store, { senderId: null, messages: [], isLoading: false });
      },
    };
  }),
);
