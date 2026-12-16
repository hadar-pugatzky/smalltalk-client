/** read-only view the list renders (lets a caller force a loading state) */
export type AtInfiniteView<T> = { items: T[]; total: number; loading: boolean; more: boolean; loadMore: () => void };
