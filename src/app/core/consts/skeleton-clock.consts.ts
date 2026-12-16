export const MARKS: Record<string, number> = {};

export const SIGNALS: Record<string, any> = {};

export const SKELETON_MILLISECONDS = { usr: 700, chats: 650, conv: 750, cx: 900, q: 1000 };

/** lazily-loaded detail (read ticks, reader lists): first ask schedules a pseudo-random delay, cached per key */
export const DONE: Record<string, 1> = {};

export const PEND: Record<string, 1> = {};
