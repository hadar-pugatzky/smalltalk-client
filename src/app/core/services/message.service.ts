import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import { AttachmentDto, MessageDto } from '../types/api.types';

/** The messages of a chat and its files. */
@Injectable({ providedIn: 'root' })
export class MessageService {
  constructor(private readonly _httpClient: HttpClient) {}

  /** The chat's newest messages, newest first. */
  public newest(chatRoomId: string, limit: number): Observable<MessageDto[]> {
    return this._httpClient.get<MessageDto[]>(`${API_BASE}/message`, { params: { chatRoomId, limit } });
  }

  public last(chatRoomId: string): Observable<MessageDto | null> {
    return this._httpClient.get<MessageDto | null>(`${API_BASE}/message/last-message`, { params: { chatRoomId } });
  }

  /** The messages right before or after `messageId` (itself left out), oldest first. */
  public neighbors(
    messageId: string,
    chatroomId: string,
    applicationId: string,
    direction: 'before' | 'after',
    limit: number,
  ): Observable<MessageDto[]> {
    return this._httpClient.get<MessageDto[]>(`${API_BASE}/message/neighbors`, {
      params: { messageId, chatroomId, applicationId, direction, limit },
    });
  }

  /** One message; `null` when it is missing or not allowed. */
  public one(id: string): Observable<MessageDto | null> {
    return this._httpClient.get<MessageDto | null>(`${API_BASE}/message/full/${id}`);
  }

  /** Every file sent in the chat, newest first. */
  public files(chatRoomId: string): Observable<AttachmentDto[]> {
    return this._httpClient.get<AttachmentDto[]>(`${API_BASE}/attachment/${chatRoomId}/all-media`);
  }
}
