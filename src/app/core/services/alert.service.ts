import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { Alert, RemoteCollectionApi } from '../types/saved-searches.types';

/** The user's alerts on saved searches. */
@Injectable({ providedIn: 'root' })
export class AlertService implements RemoteCollectionApi<Alert> {
  constructor(private readonly _httpClient: HttpClient) {}

  public list(): Observable<Alert[]> {
    return this._httpClient.get<Alert[]>(`${API_BASE}/alert`);
  }

  public create(fields: Partial<Alert>): Observable<Alert> {
    return this._httpClient.post<Alert>(`${API_BASE}/alert`, fields);
  }

  public update(id: string, patch: Partial<Alert>): Observable<Alert> {
    return this._httpClient.patch<Alert>(`${API_BASE}/alert/${id}`, patch);
  }

  public remove(id: string): Observable<void> {
    return this._httpClient.delete<void>(`${API_BASE}/alert/${id}`);
  }
}
