import { ChatSummary } from '../types/chat.types';

/* the chat stores' lookup, registered at boot (see BootService) */
const source: { chatById: (id: string) => ChatSummary | undefined } = { chatById: () => undefined };

/**
 * Lets plain functions (query expressions, facet labels) name a chat without an injector. Components inject
 * `ChatsStore` instead.
 */
export function setChatSource(chatById: (id: string) => ChatSummary | undefined): void {
  source.chatById = chatById;
}

export const knownChat = (id: string): ChatSummary | undefined => source.chatById(id);
