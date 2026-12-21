import { Message } from '@core/types/chat.types';

/** A message in the panel; `day` is set on the first one of each day. */
export type AlertPanelRow = { message: Message; day: string | null; isHit: boolean };
