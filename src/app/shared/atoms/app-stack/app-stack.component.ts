import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AppsStore } from '@core/state/apps.store';
import { appList } from '@core/domain/app-scope.util';
import { AvatarComponent } from '../avatar/avatar.component';
import { UNKNOWN_APP } from '@core/consts/app.consts';
import { AppSource } from '@core/types/chat.types';

/** Atom · app badge — one square for a single app, a stack for multi / all scopes. */
@Component({
  selector: 'app-app-stack',
  standalone: true,
  imports: [AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app-stack.component.scss',
  templateUrl: './app-stack.component.html',
})
export class AppStackComponent {
  private readonly _appsStore = inject(AppsStore);
  public readonly $appKey = input<string>('', { alias: 'appKey' });
  public readonly $size = input(20, { alias: 'size' });
  public readonly $appIds = computed(() => appList(this.$appKey()) || []);
  public readonly $halfCount = computed(() => Math.round(this.$size() * 0.5));
  public readonly $single = computed(() => {
    const appIds = appList(this.$appKey());
    if (!appIds || appIds.length <= 1) {
      return this.app(appIds ? appIds[0] : this.$appKey());
    }
    return null;
  });
  /** an id the user cannot see shows as an "unavailable app" chip */
  public app = (appId: string): AppSource => this._appsStore.appById(appId) || UNKNOWN_APP;
}
