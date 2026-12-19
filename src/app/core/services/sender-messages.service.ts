import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { windowParams } from '../domain/day-label.util';
import { DateRange } from '../types/chat.types';
import { UserMessagesDto } from '../types/sender-messages.types';

/** What one person wrote in another person's chats. */
@Injectable({ providedIn: 'root' })
export class SenderMessagesService {
  constructor(private readonly _httpClient: HttpClient) {}

  public page(
    senderId: string,
    subjectId: string,
    range: DateRange,
    skip: number,
    limit: number,
  ): Observable<UserMessagesDto> {
    return this._httpClient.get<UserMessagesDto>(`${API_BASE}/chatroom/combined-search/byUser`, {
      params: { ...windowParams(range), userId: senderId, userIds: JSON.stringify([subjectId]), skip, limit },
    });
  }
}
