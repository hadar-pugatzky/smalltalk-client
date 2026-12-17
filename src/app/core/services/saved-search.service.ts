import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { RemoteCollectionApi, SavedSearch } from '../types/saved-searches.types';

/** Saved searches: the user's own plus the team's shared ones. */
@Injectable({ providedIn: 'root' })
export class SavedSearchService implements RemoteCollectionApi<SavedSearch> {
  constructor(private readonly _httpClient: HttpClient) {}

  public list(): Observable<SavedSearch[]> {
    return this._httpClient.get<SavedSearch[]>(`${API_BASE}/saved-search`);
  }

  public create(fields: Partial<SavedSearch>): Observable<SavedSearch> {
    return this._httpClient.post<SavedSearch>(`${API_BASE}/saved-search`, fields);
  }

  public update(id: string, patch: Partial<SavedSearch>): Observable<SavedSearch> {
    return this._httpClient.patch<SavedSearch>(`${API_BASE}/saved-search/${id}`, patch);
  }

  /** Also deletes the user's alerts and queues on this search. */
  public remove(id: string): Observable<void> {
    return this._httpClient.delete<void>(`${API_BASE}/saved-search/${id}`);
  }
}
