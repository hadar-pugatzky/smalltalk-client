export type Block = { date: string; messages: { message: any; base: number }[] };

/** One bubble of the empty-pane "conversation builds up" animation: whose it is (yours is green) and how long. */
export type BuildupBubble = { isOut: boolean; size: 'short' | 'medium' | 'long' };
