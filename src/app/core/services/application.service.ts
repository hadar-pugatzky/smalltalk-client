import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { ApplicationDto } from '../types/chat.types';

/** The applications the user may see. */
@Injectable({ providedIn: 'root' })
export class ApplicationService {
  constructor(private readonly _httpClient: HttpClient) {}

  public list(): Observable<ApplicationDto[]> {
    return this._httpClient.get<ApplicationDto[]>(`${API_BASE}/application`);
  }
}
