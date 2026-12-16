import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { SearchPage, SearchRequest } from '../types/search.types';

/** `POST /api/v1/search`: one page of matching messages, newest first, for any of the four searches. */
@Injectable({ providedIn: 'root' })
export class SearchService {
  constructor(private readonly _httpClient: HttpClient) {}

  public search(request: SearchRequest): Observable<SearchPage> {
    return this._httpClient.post<SearchPage>(`${API_BASE}/search`, request);
  }
}
