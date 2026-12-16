import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { corpus, appList } from '@core/data/corpus.db';
import { AvatarComponent } from '../avatar/avatar.component';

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
  public readonly $id = input<string>('', { alias: 'id' });
  public readonly $size = input(20, { alias: 'size' });
  public readonly $list = computed(() => appList(this.$id()) || []);
  public readonly $halfCount = computed(() => Math.round(this.$size() * 0.5));
  public readonly $single = computed(() => {
    const list = appList(this.$id());
    if (!list || list.length <= 1) {
      return corpus.appById[list ? list[0] : this.$id()] || (corpus.appById as any).none;
    }
    return null;
  });
  public app = (appId: string) => corpus.appById[appId];
}
