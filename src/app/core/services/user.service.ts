import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { UserDto } from '../types/api.types';

/** The users of the applications. */
@Injectable({ providedIn: 'root' })
export class UserService {
  constructor(private readonly _httpClient: HttpClient) {}

  /** Users by id; ids that are missing or not allowed are left out. */
  public byIds(ids: string[]): Observable<UserDto[]> {
    return this._httpClient.post<UserDto[]>(`${API_BASE}/user/ids`, { ids });
  }
}
