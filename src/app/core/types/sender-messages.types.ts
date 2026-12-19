import { ChatDay, Message } from './chat.types';
import { MessageDto } from './api.types';

/** `GET chatroom/combined-search/byUser`: a page of one user's messages, newest first, and how many there are. */
export type UserMessagesDto = { count: { messages: number }; data: MessageDto[] };

/** One message a sender wrote in one of the picked user's chats. */
export type SenderMessage = { chatId: string; day: Pick<ChatDay, 'date' | 'iso'>; message: Message };
