export const MARKS: Record<string, number> = {};

export const SIGNALS: Record<string, any> = {};

export const SKELETON_MILLISECONDS = { users: 700, chats: 650, conversation: 750, complexSearch: 900, search: 1000 };

/** lazily-loaded detail (read ticks, reader lists): first ask schedules a pseudo-random delay, cached per key */
export const DONE: Record<string, 1> = {};

export const PENDING: Record<string, 1> = {};
