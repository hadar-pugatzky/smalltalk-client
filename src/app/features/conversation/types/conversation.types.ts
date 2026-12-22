/** One day of the loaded messages; `iso` is its local date (`2026-12-22`). */
export type Block = { date: string; iso: string; messages: { message: any; base: number }[] };

/** One bubble of the empty-pane "conversation builds up" animation: whose it is (yours is green) and how long. */
export type BuildupBubble = { isOut: boolean; size: 'short' | 'medium' | 'long' };
