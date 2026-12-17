import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { Queue, RemoteCollectionApi, SeenRecord } from '../types/saved-searches.types';

/** Queues (the user's own plus the team's shared ones) and the team's seen marks on queue items. */
@Injectable({ providedIn: 'root' })
export class QueueService implements RemoteCollectionApi<Queue> {
  constructor(private readonly _httpClient: HttpClient) {}

  public list(): Observable<Queue[]> {
    return this._httpClient.get<Queue[]>(`${API_BASE}/queue`);
  }

  public create(fields: Partial<Queue>): Observable<Queue> {
    return this._httpClient.post<Queue>(`${API_BASE}/queue`, fields);
  }

  public update(id: string, patch: Partial<Queue>): Observable<Queue> {
    return this._httpClient.patch<Queue>(`${API_BASE}/queue/${id}`, patch);
  }

  public remove(id: string): Observable<void> {
    return this._httpClient.delete<void>(`${API_BASE}/queue/${id}`);
  }

  /** Seen marks by queue item id; the user's own have `by: 'me'`. */
  public seen(): Observable<Record<string, SeenRecord>> {
    return this._httpClient.get<Record<string, SeenRecord>>(`${API_BASE}/queue/seen`);
  }

  public markSeen(itemIds: string[], at: string): Observable<void> {
    return this._httpClient.post<void>(`${API_BASE}/queue/seen`, { itemIds, at });
  }

  public markUnseen(itemId: string): Observable<void> {
    return this._httpClient.delete<void>(`${API_BASE}/queue/seen/${encodeURIComponent(itemId)}`);
  }
}
