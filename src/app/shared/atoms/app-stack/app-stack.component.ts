import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { D, appList } from '@core/data/corpus.db';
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
  public readonly $half = computed(() => Math.round(this.$size() * 0.5));
  public readonly $single = computed(() => {
    const l = appList(this.$id());
    if (!l || l.length <= 1) {
      return D.appById[l ? l[0] : this.$id()] || (D.appById as any).none;
    }
    return null;
  });
  public app = (x: string) => D.appById[x];
}
