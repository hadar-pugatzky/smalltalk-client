import { Injectable, NgZone, effect, inject } from '@angular/core';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { appHas } from '@core/domain/app-scope.util';
import { AppsStore } from '@core/state/apps.store';
import { AppStore } from '@core/state/app.store';
import { SearchStore } from '@core/state/search.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { AlertsStore } from '@core/state/alerts.store';
import { QueueItemsStore } from '@core/state/queue-items.store';
import { PeopleStore } from '@core/state/people.store';
import { ScopeChatsStore } from '@core/state/scope-chats.store';
import { UsersStore } from '@core/state/users.store';
import { Chat, ChatSummary } from '@core/types/chat.types';
import { startKeyboard } from './engines/keyboard.engine';
import { startTour } from './engines/tour.engine';

/**
 * Bridges the prototype's framework-free keyboard + tour layers to the Angular store.
 * They read window.STState / STData and act through window.STDispatch; they run outside
 * the Angular zone (they observe the whole DOM) and re-enter it only to dispatch.
 */
@Injectable({ providedIn: 'root' })
export class LegacyBridge {
  private _store = inject(AppStore);
  private _appsStore = inject(AppsStore);
  private _searchStore = inject(SearchStore);
  private _savedSearchesStore = inject(SavedSearchesStore);
  private _alertsStore = inject(AlertsStore);
  private _queueItemsStore = inject(QueueItemsStore);
  private _peopleStore = inject(PeopleStore);
  private _scopeChatsStore = inject(ScopeChatsStore);
  private _usersStore = inject(UsersStore);
  private _zone = inject(NgZone);
  private _isStarted = false;
  constructor() {
    const globalWindow = window as any;
    globalWindow.STData = this._engineData();
    globalWindow.TIME_ZONE = TIME_ZONE;
    globalWindow.STAppHas = appHas;
    /* `STData.chats` holds only the chats of the date range, plus the open one */
    globalWindow.STChatInRange = (chat: ChatSummary) => !!this._scopeChatsStore.chatById(chat.id);
    globalWindow.STDispatch = (action: any) => this._zone.run(() => this._store.dispatch(action));
    effect(() => {
      /* the engines still read the searches, saved searches, alerts and queues under their old AppState keys */
      globalWindow.STState = {
        ...this._store.$state(),
        complexSearchRun: this._store.$complexSearchRun(),
        listSearch: this._searchStore.combinedSearchText(),
        chatSearch: this._searchStore.chatSearchText(),
        savedSearches: this._savedSearchesStore.mine(),
        alerts: this._alertsStore.entities(),
        ...this._queueItemsStore.queueState(),
      };
    });
  }
  /** What the engines read as `STData`: the stores' current chats, people and users; only the open chat has messages. */
  private _engineData(): object {
    const chats = (): (Chat | ChatSummary)[] => {
      const openChat = this._store.$activeChat();
      const others = this._scopeChatsStore.chats().filter((chat) => chat.id !== openChat?.id);
      return openChat ? [openChat, ...others] : others;
    };
    const people = () => this._peopleStore.people();
    const users = () => this._usersStore.users();
    const appIds = () => this._appsStore.applicationOrder();
    return {
      get appIds() {
        return appIds();
      },
      get chats() {
        return chats();
      },
      get people() {
        return people();
      },
      get subjects() {
        return users();
      },
      get subjectById() {
        return Object.fromEntries(users().map((user) => [user.id, user]));
      },
    };
  }
  /** panes API used by the tour helpers (set by the shell) */
  public setPanes(panes: { users: (on: boolean) => void; chat: (on: boolean) => void }): void {
    (window as any).STPanes = panes;
  }
  public start(): void {
    if (this._isStarted) {
      return;
    }
    this._isStarted = true;
    this._zone.runOutsideAngular(() => {
      startKeyboard();
      startTour();
    });
  }
}
