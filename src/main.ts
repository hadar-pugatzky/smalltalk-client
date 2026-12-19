import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig, offlineConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { isServerUnreachable } from './app/core/domain/offline.util';
import { OfflinePageComponent } from './app/core/routes/offline/offline-page.component';

bootstrapApplication(AppComponent, appConfig).catch((error) => {
  console.error(error);
  if (!isServerUnreachable(error)) {
    return;
  }
  /* the server is down: swap the app for the offline page (Snake while it waits) */
  document.body.replaceChildren(document.createElement('app-offline-page'));
  bootstrapApplication(OfflinePageComponent, offlineConfig).catch((offlineError) => console.error(offlineError));
});
