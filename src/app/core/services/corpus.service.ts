import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { hydrateCorpus } from '../data/corpus.db';
import { Caps } from '../domain/capsules.util';
import { Nick } from '../domain/nickname.util';
import { enrichCorpus } from '../domain/file-content.util';
import { AppStore } from '../state/app.store';
import { CorpusDto } from '../types/corpus.types';

/** Loads the read-only corpus + capsule list and initialises the client state. */
@Injectable({ providedIn: 'root' })
export class CorpusService {
  private _http = inject(HttpClient);
  private _store = inject(AppStore);

  public async boot(): Promise<void> {
    const [dto] = await Promise.all([
      firstValueFrom(this._http.get<CorpusDto>('/api/bootstrap')),
      Caps.init(this._http),
    ]);
    hydrateCorpus(dto);
    Nick.init();
    enrichCorpus();
    this._store.init();
  }
}
