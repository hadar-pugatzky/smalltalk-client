/** How often the open chat's newest messages are read again. */
export const OPEN_CHAT_POLL_MILLISECONDS = 3_000;

/** How often the recently active chats are read again, for the chats and users columns. */
export const CHAT_LISTS_POLL_MILLISECONDS = 5_000;

/** Each read of the active chats goes this far back before the previous one, for messages that were collected late. */
export const ACTIVE_CHATS_OVERLAP_MILLISECONDS = 3_600_000;
