import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { D, appList } from '@core/data/corpus.db';
import { AvatarComponent } from '../avatar/avatar.component';

/** Atom · app badge — one square for a single app, a stack for multi / all scopes. */
@Component({
  selector: 'st-app-stack',
  standalone: true,
  imports: [AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` @if (single(); as a) {
      <div
        st-avatar
        [letter]="a.letter"
        [color]="a.color"
        [size]="size()"
        square
        [fontSize]="half()"
      ></div>
    } @else {
      <span
        class="apst"
        [style.--s]="size() + 'px'"
      >
        @for (x of list().slice(0, 4); track x) {
          <i
            [style.background]="app(x).color"
            [title]="app(x).name"
            >{{ app(x).letter }}</i
          >
        }
        @if (list().length > 4) {
          <i class="more">+{{ list().length - 4 }}</i>
        }
      </span>
    }`,
})
export class AppStackComponent {
  readonly id = input<string>('');
  readonly size = input(20);
  readonly list = computed(() => appList(this.id()) || []);
  readonly half = computed(() => Math.round(this.size() * 0.5));
  readonly single = computed(() => {
    const l = appList(this.id());
    if (!l || l.length <= 1) return D.appById[l ? l[0] : this.id()] || (D.appById as any).none;
    return null;
  });
  app = (x: string) => D.appById[x];
}
