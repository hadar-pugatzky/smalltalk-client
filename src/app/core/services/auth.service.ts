import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { CurrentUser } from '../types/auth.types';

@Injectable({ providedIn: 'root' })
export class AuthService {
  constructor(private readonly _httpClient: HttpClient) {}

  /** The signed-in user. The applications they may see are `GET /application`. */
  public me(): Observable<CurrentUser> {
    return this._httpClient.get<CurrentUser>(`${API_BASE}/auth/me`);
  }
}
