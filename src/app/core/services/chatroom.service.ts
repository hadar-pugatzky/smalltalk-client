import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { scopeParams } from '../domain/scope-params.util';
import {
  ChatroomListDto,
  ChatroomOneDto,
  DateRange,
  GalleryItem,
  MessagePageCursor,
  MessagePageDto,
} from '../types/chat.types';

/** Chat rooms, their messages (paged) and their files. */
@Injectable({ providedIn: 'root' })
export class ChatroomService {
  constructor(private readonly _httpClient: HttpClient) {}

  /** The visible chats in the scope (all of `userId`'s, when given), newest first. */
  public list(appScope: string, range: DateRange, userId?: string): Observable<ChatroomListDto> {
    return this._httpClient.get<ChatroomListDto>(`${API_BASE}/chatroom`, {
      params: scopeParams(appScope, range, { userId }),
    });
  }

  /** How many visible chats each application has. */
  public countByApp(): Observable<Record<string, number>> {
    return this._httpClient.get<Record<string, number>>(`${API_BASE}/chatroom/count-by-app`);
  }

  /** One chat; a 404 when it is missing or not allowed. */
  public one(id: string, userId?: string): Observable<ChatroomOneDto> {
    const params = userId ? new HttpParams().set('userId', userId) : new HttpParams();
    return this._httpClient.get<ChatroomOneDto>(`${API_BASE}/chatroom/${id}`, { params });
  }

  /** A page of messages; `ownerId` decides which side is "out". */
  public messages(id: string, ownerId: string | null, cursor: MessagePageCursor): Observable<MessagePageDto> {
    const values: Record<string, string | undefined> = { ownerId: ownerId ?? undefined, ...cursor };
    const params = Object.entries(values).reduce(
      (accumulated, [key, value]) => (value ? accumulated.set(key, value) : accumulated),
      new HttpParams(),
    );
    return this._httpClient.get<MessagePageDto>(`${API_BASE}/chatroom/${id}/messages`, { params });
  }

  public gallery(id: string): Observable<GalleryItem[]> {
    return this._httpClient.get<GalleryItem[]>(`${API_BASE}/chatroom/${id}/gallery`);
  }
}
