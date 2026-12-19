import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { EMPTY, Observable, expand, firstValueFrom, reduce } from 'rxjs';
import { CHATROOM_PAGE_SIZE } from '../consts/api-shape.consts';
import { API_BASE } from '../consts/app.consts';
import { windowParams } from '../domain/day-label.util';
import { ChatroomDto } from '../types/api.types';
import { DateRange } from '../types/chat.types';

/** Chat rooms. */
@Injectable({ providedIn: 'root' })
export class ChatroomService {
  constructor(private readonly _httpClient: HttpClient) {}

  /** Every visible chat with a message in the range (only `userId`'s, when given), newest first, read page by page. */
  public list(range: DateRange, userId?: string): Observable<ChatroomDto[]> {
    return this._list({ ...windowParams(range), ...(userId ? { userIds: JSON.stringify([userId]) } : {}) });
  }

  /** Every visible chat with a message since `since`, newest first. */
  public activeSince(since: Date): Promise<ChatroomDto[]> {
    return firstValueFrom(this._list({ fromDatetime: since.toISOString() }));
  }

  private _list(filters: Record<string, string>): Observable<ChatroomDto[]> {
    const page = (skip: number): Observable<ChatroomDto[]> =>
      this._httpClient.get<ChatroomDto[]>(`${API_BASE}/chatroom`, {
        params: {
          ...filters,
          sortBy: 'latestMessageDateTime',
          sortDirection: 'desc',
          skip,
          limit: CHATROOM_PAGE_SIZE,
        },
      });
    return page(0).pipe(
      expand((rooms, index) => (rooms.length < CHATROOM_PAGE_SIZE ? EMPTY : page((index + 1) * CHATROOM_PAGE_SIZE))),
      reduce((all, rooms) => [...all, ...rooms], [] as ChatroomDto[]),
    );
  }

  /** One chat; `null` when it is missing or not allowed. */
  public one(id: string): Observable<ChatroomDto | null> {
    return this._httpClient.get<ChatroomDto | null>(`${API_BASE}/chatroom/${id}`);
  }
}
