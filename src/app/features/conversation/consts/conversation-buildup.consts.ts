import { BuildupBubble } from '../types/conversation.types';

/** The bubbles of the empty-pane animation, top to bottom. */
export const BUILDUP_BUBBLES: BuildupBubble[] = [
  { isOut: false, size: 'medium' },
  { isOut: true, size: 'long' },
  { isOut: false, size: 'short' },
  { isOut: true, size: 'medium' },
];

/** Gap between one bubble popping in and the next (matches the stagger in the component styles). */
export const BUILDUP_STAGGER_S = 0.35;
