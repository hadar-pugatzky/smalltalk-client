import { ApplicationConfig, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { registerLocaleData } from '@angular/common';
import he from '@angular/common/locales/he';
import { he_IL, provideNzI18n } from 'ng-zorro-antd/i18n';
import { provideNzConfig } from 'ng-zorro-antd/core/config';
import { mockBackendInterceptor } from '../mock-server/mock-backend.interceptor';
import { CorpusService } from './core/services/corpus.service';
import { CX_API } from './core/api/cx-api';
import { MockCxApi } from '../mock-server/cx-search.api';

registerLocaleData(he);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withInterceptors([mockBackendInterceptor])),
    provideAnimationsAsync(),
    provideNzI18n(he_IL),
    provideNzConfig({ message: { nzTop: 70 }, notification: { nzPlacement: 'bottomLeft' } }),
    { provide: CX_API, useClass: MockCxApi },
    provideAppInitializer(() => inject(CorpusService).boot()),
  ],
};
