import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnDestroy, inject, signal } from '@angular/core';
import { API_BASE } from '@core/consts/app.consts';
import { OFFLINE_RETRY_MS } from '@core/consts/offline.consts';
import { isServerUnreachable } from '@core/domain/offline.util';
import { LogoComponent } from '@shared/atoms/logo/logo.component';
import { SnakeGameComponent } from '@features/easter-eggs/organisms/snake-game/snake-game.component';
import { OFFLINE_LABELS } from '@features/easter-eggs/mapping/easter-eggs.label-map';

/**
 * Page · shown instead of the app when the server can't be reached at startup (see `main.ts`). Offers Snake while it waits,
 * checks every few seconds, and reloads once the server answers.
 */
@Component({
  selector: 'app-offline-page',
  standalone: true,
  imports: [LogoComponent, SnakeGameComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './offline-page.component.scss',
  templateUrl: './offline-page.component.html',
})
export class OfflinePageComponent implements OnDestroy {
  private _httpClient = inject(HttpClient);
  public readonly labels = OFFLINE_LABELS;
  public readonly $isChecking = signal(false);
  private _timer = setInterval(() => this.check(), OFFLINE_RETRY_MS);

  /** Any answer that isn't "unreachable" means the server is back: reload and let the app start (or show its own error). */
  public check(): void {
    if (this.$isChecking()) {
      return;
    }
    this.$isChecking.set(true);
    this._httpClient.get(`${API_BASE}/auth/me`).subscribe({
      next: () => location.reload(),
      error: (error: unknown) => {
        if (!isServerUnreachable(error)) {
          location.reload();
          return;
        }
        this.$isChecking.set(false);
      },
    });
  }

  public ngOnDestroy(): void {
    clearInterval(this._timer);
  }
}
