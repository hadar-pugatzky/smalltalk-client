import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';
import { buildCorpus } from './corpus/corpus.builder';
import { capsulesSearch } from './capsules.db';
import { Handler } from './types/mock-backend.types';

/**
 * Mock backend. Every request to `/api/*` is answered in-process with
 * simulated network latency; anything else passes through untouched.
 * Swap this interceptor out (app.config.ts) to talk to a real server.
 */
const routes: Record<string, { latency: () => number; handle: Handler }> = {
  'GET /api/bootstrap': { latency: () => 350, handle: () => wire(buildCorpus()) },
  'GET /api/capsules': { latency: () => 140 + Math.random() * 160, handle: (p) => capsulesSearch(p.get('q') || '') },
};

/** Emulates the wire: the client only ever sees plain JSON (no shared references). */
function wire<T>(o: T): T {
  return JSON.parse(JSON.stringify(o));
}

export const mockBackendInterceptor: HttpInterceptorFn = (req, next) => {
  const url = new URL(req.urlWithParams, location.origin);
  if (!url.pathname.startsWith('/api/')) {
    return next(req);
  }
  const route = routes[req.method + ' ' + url.pathname];
  if (!route) {
    return throwError(() => new HttpResponse({ status: 404, statusText: 'Not found', url: req.url }));
  }
  try {
    const body = route.handle(url.searchParams, req.body);
    return of(new HttpResponse({ status: 200, body, url: req.url })).pipe(delay(route.latency()));
  } catch (e) {
    console.error('[mock-backend]', req.method, url.pathname, e);
    return throwError(() => new HttpResponse({ status: 500, statusText: String(e), url: req.url }));
  }
};
