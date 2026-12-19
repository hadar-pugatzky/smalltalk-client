import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map, of, switchMap } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { SAVED_SEARCH_PAGE_SIZE } from '../consts/saved-searches.consts';
import { toQueueFields, toSavedSearch } from '../domain/saved-searches.model';
import { QueueDto, RemoteCollectionApi, SavedSearch } from '../types/saved-searches.types';

const QUEUES_API = `${API_BASE}/queues`;

/** Saved searches (`/queues`): every one on an application the user may see, newest first. */
@Injectable({ providedIn: 'root' })
export class SavedSearchService implements RemoteCollectionApi<SavedSearch> {
  constructor(private readonly _httpClient: HttpClient) {}

  public list(): Observable<SavedSearch[]> {
    return this._pagesFrom(0).pipe(map((queues) => queues.map(toSavedSearch)));
  }

  public create(fields: Partial<SavedSearch>): Observable<SavedSearch> {
    return this._httpClient.post<QueueDto>(`${QUEUES_API}/save`, toQueueFields(fields)).pipe(map(toSavedSearch));
  }

  /** The server answers with the saved search as it was, so the changes are added here. */
  public update(id: string, patch: Partial<SavedSearch>): Observable<SavedSearch> {
    const queueChanges = toQueueFields(patch);
    return this._httpClient
      .patch<QueueDto>(`${QUEUES_API}/${id}`, { id, queueChanges })
      .pipe(map((previous) => toSavedSearch({ ...previous, ...queueChanges })));
  }

  public remove(id: string): Observable<void> {
    return this._httpClient.delete<QueueDto>(`${QUEUES_API}/${id}`).pipe(map(() => undefined));
  }

  /** A copy the user administers; the server names it. */
  public duplicate(queueId: string): Observable<SavedSearch> {
    return this._httpClient.post<QueueDto>(`${QUEUES_API}/duplicate`, { queueId }).pipe(map(toSavedSearch));
  }

  private _pagesFrom(skip: number): Observable<QueueDto[]> {
    return this._httpClient
      .get<QueueDto[]>(QUEUES_API, { params: { skip, limit: SAVED_SEARCH_PAGE_SIZE } })
      .pipe(
        switchMap((page) =>
          page.length < SAVED_SEARCH_PAGE_SIZE
            ? of(page)
            : this._pagesFrom(skip + SAVED_SEARCH_PAGE_SIZE).pipe(map((rest) => [...page, ...rest])),
        ),
      );
  }
}
