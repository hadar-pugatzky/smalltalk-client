import { ChangeDetectionStrategy, Component, OnDestroy, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { corpus, appKey, appList } from '@core/data/corpus.db';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { InfiniteSentinelComponent, Infinite } from '../infinite/infinite-scroll.component';
import { AppSource } from '@core/types/corpus.types';

/** Molecule · multi-select app scope dropdown */
@Component({
  selector: 'app-app-picker',
  standalone: true,
  imports: [FormsModule, IconComponent, AvatarComponent, PortalDirective, OutsideDirective, InfiniteSentinelComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './app-picker.component.html',
  styleUrl: './app-picker.component.scss',
})
export class AppPickerComponent implements OnDestroy {
  public readonly $anchor = input.required<HTMLElement>({ alias: 'anchor' });
  public readonly $current = input.required<string>({ alias: 'current' });
  public readonly pick = output<string>();
  public readonly closed = output<void>();
  public rect!: DOMRect;
  public viewportWidth = innerWidth;
  public readonly real: AppSource[] = corpus.apps.filter((appSource) => appSource.id !== 'all');
  public readonly realIds = this.real.map((appSource) => appSource.id);
  public readonly $query = signal('');
  public readonly $selected = signal<string[]>([]);
  public readonly $list = computed(() =>
    this.real.filter((appSource) => appSource.name.toLowerCase().includes(this.$query().toLowerCase())),
  );
  public readonly $allOn = computed(() => this.$selected().length === this.real.length);
  public readonly infinite = new Infinite<AppSource>(
    () => this.$list(),
    () => this.$query(),
    12,
  );
  public readonly $label = computed(() => {
    const selected = this.$selected();
    return !selected.length
      ? 'בחר לפחות אפליקציה אחת'
      : this.$allOn()
        ? 'הצג את כל האפליקציות'
        : selected.length === 1
          ? 'הצג את ' + corpus.appById[selected[0]].name
          : 'הצג ' + selected.length + ' אפליקציות יחד';
  });
  public atLeastEight = (value: number) => Math.max(8, value);
  public ngOnInit(): void {
    this.rect = this.$anchor().getBoundingClientRect();
    const currentList = appList(this.$current());
    this.$selected.set(currentList === null ? this.realIds : currentList);
  }
  public toggle(id: string): void {
    this.$selected.update((selected) =>
      selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id],
    );
  }
  public userCount = (id: string) => corpus.subjects.filter((subject: any) => subject.appIds.includes(id)).length;
  public apply(): void {
    this.pick.emit(this.$allOn() ? 'all' : appKey(this.$selected()));
    this.closed.emit();
  }
  public ngOnDestroy(): void {
    this.infinite.destroy();
  }
}
