import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { corpus, appList } from '@core/data/corpus.db';
import { AvatarComponent } from '../avatar/avatar.component';
import { UNKNOWN_APP } from '@core/consts/app.consts';
import { AppSource } from '@core/types/corpus.types';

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
  public app = (appId: string): AppSource => corpus.appById[appId] || UNKNOWN_APP;
}
