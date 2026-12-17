import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { scopeParams } from '../domain/scope-params.util';
import { DateRange, Person, Subject } from '../types/chat.types';

/** The users column and people's names. */
@Injectable({ providedIn: 'root' })
export class UserService {
  constructor(private readonly _httpClient: HttpClient) {}

  /** Members of the visible chats with messages in the range, newest activity first. */
  public list(appScope: string, range: DateRange): Observable<Subject[]> {
    return this._httpClient.get<Subject[]>(`${API_BASE}/user`, { params: scopeParams(appScope, range) });
  }

  /** People by id; ids the server does not know are left out. */
  public bulk(ids: string[]): Observable<Record<string, Person>> {
    return this._httpClient.post<Record<string, Person>>(`${API_BASE}/user/bulk`, { ids });
  }
}
