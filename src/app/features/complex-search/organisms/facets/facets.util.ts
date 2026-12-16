import { AppStore } from '@core/state/app.store';
import { FacetContext } from '@core/types/facets.types';

export const setPeriod = (store: AppStore, facetContext: FacetContext, patch: any) =>
  store.dispatch({ type: 'SET_COMPLEX_SEARCH_PERIOD', period: { ...facetContext.period, ...patch } });
