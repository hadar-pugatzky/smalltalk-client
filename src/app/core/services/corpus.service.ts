import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { hydrateCorpus } from '../data/corpus.db';
import { Caps } from '../domain/capsules.util';
import { Nick } from '../domain/nickname.util';
import { enrichCorpus } from '../domain/file-content.util';
import { AppStore } from '../state/app.store';
import { CorpusDto } from '../models/corpus.types';

/** Loads the read-only corpus + capsule list and initialises the client state. */
@Injectable({ providedIn: 'root' })
export class CorpusService {
  private http = inject(HttpClient);
  private store = inject(AppStore);

  async boot(): Promise<void> {
    const [dto] = await Promise.all([
      firstValueFrom(this.http.get<CorpusDto>('/api/bootstrap')),
      Caps.init(this.http),
    ]);
    hydrateCorpus(dto);
    Nick.init();
    enrichCorpus();
    this.store.init();
  }
}
