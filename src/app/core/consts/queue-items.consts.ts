/** Opening the queues page again within this time keeps the loaded items. */
export const QUEUE_ITEMS_FRESH_MILLISECONDS = 60_000;

/** A column with fewer waiting rows than this loads the next page by itself (nothing to scroll). */
export const QUEUE_MIN_ROWS = 10;
