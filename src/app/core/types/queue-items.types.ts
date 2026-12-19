import { CallState, MatchedChat } from './search.types';
import { QueueItem } from './saved-searches.types';

/** One queue's loaded items, newest first, and where its paging stands. */
export type QueueLoad = {
  /** the saved search the items came from; a change reloads them */
  searchKey: string;
  items: QueueItem[];
  /** matching messages, loaded or not */
  total: number;
  matchedChats: MatchedChat[];
  chatsLoaded: number;
  callState: CallState;
  loadedAt: number;
};
