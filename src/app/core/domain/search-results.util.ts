import { ComplexSearchFilters, ComplexSearchModes } from '../types/facets.types';
import { ComplexSearchResultsView, ComplexSearchRow } from '../types/complex-search.types';
import { RanQuery } from '../types/query.types';
import { SearchSlice } from '../types/search.types';
import { SEARCH_CANCELLED } from '../consts/search.consts';
import { applyFacets, filtersActive } from './facets.util';
import { findMatchText } from './file-content.util';
import { groupByChat, snipAround } from './query.engine';
import { isSearchLoading, searchError, sliceHasMore } from './search.util';

/** The loaded hits of a complex / general search, filtered, grouped by chat and sorted, as result rows. */
export function complexSearchResultsView(
  slice: SearchSlice,
  ranQuery: RanQuery,
  filters: ComplexSearchFilters,
  modes: ComplexSearchModes,
  sort: string,
  resultsTotal: number,
): ComplexSearchResultsView {
  const terms = ranQuery.terms || [];
  const shown = applyFacets(ranQuery.results, filters, modes, terms);
  const order = new Map(ranQuery.results.map((matchRecord, index) => [matchRecord.message.id, index]));
  const groups = groupByChat(shown);
  const sorted =
    (sort || 'hits') === 'recent'
      ? groups
          .slice()
          .sort(
            (firstGroup, secondGroup) =>
              (order.get(secondGroup.last.message.id) || 0) - (order.get(firstGroup.last.message.id) || 0),
          )
      : groups;
  const rows = sorted.reduce<Record<string, ComplexSearchRow>>((byChat, group) => {
    const matchText = findMatchText(group.first.message, terms);
    byChat[group.chat.id] = {
      chat: group.chat,
      messageId: group.first.message.id,
      time: group.last.message.t,
      source: matchText.source,
      snippet: snipAround(matchText.text, terms),
      hasAttachment: !!group.first.message.attach,
    };
    return byChat;
  }, {});
  const error = searchError(slice);
  const isFirstPageLoading = isSearchLoading(slice) && slice.ids.length === 0;
  return {
    phase: isFirstPageLoading ? 'loading' : error === SEARCH_CANCELLED ? 'cancelled' : error ? 'error' : 'ready',
    items: sorted.map((group) => ({ chatId: group.chat.id, count: group.count })),
    rows,
    hasMore: sliceHasMore(slice) && !error,
    isLoadingMore: isSearchLoading(slice) && slice.ids.length > 0,
    total: filtersActive(filters) > 0 ? shown.length : resultsTotal,
    /* chats that are not loaded yet count too, unless a filter (which sees only loaded ones) is on */
    chats: filtersActive(filters) > 0 ? sorted.length : slice.matchedChats.length,
    before: resultsTotal,
  };
}
