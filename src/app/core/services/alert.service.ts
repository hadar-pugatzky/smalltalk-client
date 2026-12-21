import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { AlertDto } from '../types/alerts.types';

/** The user's alerts: messages that matched their alert rules. The paths are the API's, spelling included. */
@Injectable({ providedIn: 'root' })
export class AlertService {
  constructor(private readonly _httpClient: HttpClient) {}

  /** Newest first. */
  public list(skip: number, limit: number): Observable<AlertDto[]> {
    return this._httpClient.get<AlertDto[]>(`${API_BASE}/alert`, { params: { skip, limit } });
  }

  public unseenCount(): Observable<number> {
    return this._httpClient.get<number>(`${API_BASE}/alert/notReadenCount`);
  }

  /** The alert as it was before; `null` when it is missing. */
  public setSeen(alertId: string, isSeen: boolean): Observable<AlertDto | null> {
    return this._httpClient.post<AlertDto | null>(`${API_BASE}/alert/markReaden`, { alertId, isReaden: isSeen });
  }
}
