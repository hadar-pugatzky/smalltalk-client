import { AppStore } from '@core/state/app.store';
import { FacetCtx } from '@core/types/facets.types';

export const setPeriod = (store: AppStore, ctx: FacetCtx, patch: any) =>
  store.dispatch({ type: 'SET_CXPERIOD', period: { ...ctx.per, ...patch } });
