import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { EMPTY, catchError, exhaustMap, filter, from, fromEvent, merge, timer } from 'rxjs';
import {
  ACTIVE_CHATS_OVERLAP_MILLISECONDS,
  CHAT_LISTS_POLL_MILLISECONDS,
  OPEN_CHAT_POLL_MILLISECONDS,
} from '../consts/live-updates.consts';
import { ALERTS_POLL_MILLISECONDS } from '../consts/alerts.consts';
import { AlertsStore } from '../state/alerts.store';
import { AppStore } from '../state/app.store';
import { ChatsStore } from '../state/chats.store';
import { MessagesStore } from '../state/messages.store';
import { ScopeChatsStore } from '../state/scope-chats.store';
import { UsersStore } from '../state/users.store';
import { ChatroomService } from './chatroom.service';

/**
 * Shows new messages without a reload. The API pushes nothing, so the open chat and the recently active chats are read
 * again on a timer: not while the tab is hidden, and at once when it shows again.
 */
@Injectable({ providedIn: 'root' })
export class LiveUpdatesService {
  private readonly _document = inject(DOCUMENT);
  private readonly _chatroomService = inject(ChatroomService);
  private readonly _appStore = inject(AppStore);
  private readonly _messagesStore = inject(MessagesStore);
  private readonly _chatsStore = inject(ChatsStore);
  private readonly _scopeChatsStore = inject(ScopeChatsStore);
  private readonly _usersStore = inject(UsersStore);
  private readonly _alertsStore = inject(AlertsStore);
  private _listsReadAt = Date.now();

  /** Call once, when the app has started. */
  public start(): void {
    void this._refreshAlerts();
    this._every(OPEN_CHAT_POLL_MILLISECONDS, () => this._refreshOpenChat());
    this._every(CHAT_LISTS_POLL_MILLISECONDS, () => this._refreshLists());
    this._every(ALERTS_POLL_MILLISECONDS, () => this._refreshAlerts());
  }

  /** Runs `task` while the tab is visible, never twice at the same time. A failed run is left to the next one. */
  private _every(milliseconds: number, task: () => Promise<void>): void {
    merge(timer(milliseconds, milliseconds), fromEvent(this._document, 'visibilitychange'))
      .pipe(
        filter(() => !this._document.hidden),
        exhaustMap(() => from(task()).pipe(catchError(() => EMPTY))),
      )
      .subscribe();
  }

  private _refreshAlerts(): Promise<void> {
    return this._alertsStore.refresh(this._appStore.$state().page === 'alerts');
  }

  private async _refreshOpenChat(): Promise<void> {
    const { page, activeChat, queuePanel } = this._appStore.$state();
    const chatId = page === 'queues' ? queuePanel?.chatId : activeChat;
    if (chatId) {
      await this._messagesStore.refresh(chatId);
    }
  }

  private async _refreshLists(): Promise<void> {
    const startedAt = Date.now();
    const since = new Date(this._listsReadAt - ACTIVE_CHATS_OVERLAP_MILLISECONDS);
    const rooms = await this._chatroomService.activeSince(since);
    await Promise.all([
      this._chatsStore.applyActive(rooms),
      this._scopeChatsStore.applyActive(rooms),
      this._usersStore.applyActive(rooms),
    ]);
    this._listsReadAt = startedAt;
  }
}
