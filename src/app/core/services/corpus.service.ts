import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { hydrateCorpus } from '../data/corpus.db';
import { Capsules } from '../domain/capsules.util';
import { Nickname } from '../domain/nickname.util';
import { enrichCorpus } from '../domain/file-content.util';
import { AppStore } from '../state/app.store';
import { API_BASE } from '../consts/app.consts';
import { CorpusDto } from '../types/corpus.types';

/** Loads the read-only corpus + capsule list and initialises the client state. */
@Injectable({ providedIn: 'root' })
export class CorpusService {
  private _http = inject(HttpClient);
  private _store = inject(AppStore);

  public async boot(): Promise<void> {
    const [dto] = await Promise.all([
      firstValueFrom(this._http.get<CorpusDto>(`${API_BASE}/bootstrap`)),
      Capsules.init(this._http),
    ]);
    hydrateCorpus(dto);
    Nickname.init();
    enrichCorpus();
    this._store.init();
  }
}
