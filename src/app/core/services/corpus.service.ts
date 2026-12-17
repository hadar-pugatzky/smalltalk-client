import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { hydrateCorpus } from '../data/corpus.db';
import { Capsules } from '../domain/capsules.util';
import { Nickname } from '../domain/nickname.util';
import { enrichCorpus } from '../domain/file-content.util';
import { AppStore } from '../state/app.store';
import { PermissionsStore } from '../state/permissions.store';
import { SavedSearchesStore } from '../state/saved-searches.store';
import { AlertsStore } from '../state/alerts.store';
import { AppsStore } from '../state/apps.store';
import { PeopleStore } from '../state/people.store';
import { setPeopleSource } from '../domain/people-lookup.util';
import { UsersStore } from '../state/users.store';
import { QueuesStore } from '../state/queues.store';
import { API_BASE } from '../consts/app.consts';
import { CorpusDto } from '../types/chat.types';

/**
 * Loads the read-only corpus, the capsule list, the user's permissions and applications, saved searches, alerts and queues, then
 * initialises the client state.
 */
@Injectable({ providedIn: 'root' })
export class CorpusService {
  private _http = inject(HttpClient);
  private _store = inject(AppStore);
  private _permissionsStore = inject(PermissionsStore);
  private _savedSearchesStore = inject(SavedSearchesStore);
  private _alertsStore = inject(AlertsStore);
  private _queuesStore = inject(QueuesStore);
  private _appsStore = inject(AppsStore);
  private _peopleStore = inject(PeopleStore);
  private _usersStore = inject(UsersStore);

  public async boot(): Promise<void> {
    const [dto] = await Promise.all([
      firstValueFrom(this._http.get<CorpusDto>(`${API_BASE}/bootstrap`)),
      Capsules.init(this._http),
      this._permissionsStore.load(),
      this._appsStore.load(),
      this._usersStore.loadAppCounts(),
      this._savedSearchesStore.load(),
      this._alertsStore.load(),
      this._queuesStore.load(),
      this._queuesStore.loadSeen(),
    ]);
    hydrateCorpus(dto);
    /* until the bootstrap goes, everyone it names is known up front */
    this._peopleStore.upsert(dto.people);
    setPeopleSource(() => this._peopleStore.people());
    Nickname.init({
      all: () => [...Object.values(this._peopleStore.people()), ...this._usersStore.users()],
      byId: (id) => [this._peopleStore.person(id), this._usersStore.userById(id)].filter((person) => !!person),
    });
    enrichCorpus();
    this._store.init();
  }
}
