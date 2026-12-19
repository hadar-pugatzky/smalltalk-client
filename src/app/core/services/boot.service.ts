import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Capsules } from '../domain/capsules.util';
import { Nickname } from '../domain/nickname.util';
import { AppStore } from '../state/app.store';
import { PermissionsStore } from '../state/permissions.store';
import { SavedSearchesStore } from '../state/saved-searches.store';
import { AlertsStore } from '../state/alerts.store';
import { AppsStore } from '../state/apps.store';
import { PeopleStore } from '../state/people.store';
import { setPeopleSource } from '../domain/people-lookup.util';
import { UsersStore } from '../state/users.store';
import { ChatsStore } from '../state/chats.store';
import { ScopeChatsStore } from '../state/scope-chats.store';
import { setChatSource } from '../domain/chat-lookup.util';
import { readLocalStorage } from '../domain/local-storage.util';
import { readHashParams } from '../domain/url-state.util';
import { LiveUpdatesService } from './live-updates.service';
import { isQueuesEnabled } from '../consts/app.consts';
import { QueueItemsStore } from '../state/queue-items.store';

/**
 * Loads what the app needs to start (capsules, permissions, applications, saved searches and alerts), then
 * initialises the client state. Users, chats and messages load when a view asks for them;
 * the queues' items follow in the background.
 */
@Injectable({ providedIn: 'root' })
export class BootService {
  private _http = inject(HttpClient);
  private _store = inject(AppStore);
  private _permissionsStore = inject(PermissionsStore);
  private _savedSearchesStore = inject(SavedSearchesStore);
  private _alertsStore = inject(AlertsStore);
  private _queueItemsStore = inject(QueueItemsStore);
  private _liveUpdates = inject(LiveUpdatesService);
  private _appsStore = inject(AppsStore);
  private _peopleStore = inject(PeopleStore);
  private _usersStore = inject(UsersStore);
  private _chatsStore = inject(ChatsStore);
  private _scopeChatsStore = inject(ScopeChatsStore);

  public async boot(): Promise<void> {
    await Promise.all([
      /* a saved search's words can be a capsule's, so the capsules come first */
      Capsules.init(this._http).then(() => this._savedSearchesStore.load()),
      this._permissionsStore.load(),
      this._appsStore.load(),
      this._alertsStore.load(),
    ]);
    setPeopleSource(() => this._peopleStore.people());
    Nickname.init({
      all: () => [...Object.values(this._peopleStore.people()), ...this._usersStore.users()],
      byId: (id) => [this._peopleStore.person(id), this._usersStore.userById(id)].filter((person) => !!person),
    });
    setChatSource((id) => this._chatsStore.chatById(id) ?? this._scopeChatsStore.chatById(id));
    /* the linked or last picked user, so that the state can check them */
    const pickedIds = [readHashParams(location.hash || '')['u'], readLocalStorage<string | null>('st.subject', null)];
    /* an id the server rejects only means that nobody is picked */
    await this._peopleStore.ensure(pickedIds.filter((id): id is string => !!id)).catch(() => undefined);
    this._store.init();
    if (isQueuesEnabled) {
      this._queueItemsStore.start();
    }
    this._liveUpdates.start();
  }
}
