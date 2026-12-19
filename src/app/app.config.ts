import { ApplicationConfig, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { registerLocaleData } from '@angular/common';
import he from '@angular/common/locales/he';
import { he_IL, provideNzI18n } from 'ng-zorro-antd/i18n';
import { provideNzConfig } from 'ng-zorro-antd/core/config';
import { CorpusService } from './core/services/corpus.service';

registerLocaleData(he);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(),
    provideAnimationsAsync(),
    provideNzI18n(he_IL),
    provideNzConfig({ message: { nzTop: 70 }, notification: { nzPlacement: 'bottomLeft' } }),
    provideAppInitializer(() => inject(CorpusService).boot()),
  ],
};

/** The offline page (started by `main.ts` when the server can't be reached): just enough to keep checking for the server. */
export const offlineConfig: ApplicationConfig = {
  providers: [provideZoneChangeDetection({ eventCoalescing: true }), provideHttpClient()],
};
