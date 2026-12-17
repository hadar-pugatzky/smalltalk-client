import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, input, output, signal } from '@angular/core';
import { PermissionsStore } from '@core/state/permissions.store';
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
  public readonly $currentAppId = input.required<string>({ alias: 'currentAppId' });
  public readonly pick = output<string>();
  public readonly closed = output<void>();
  public rect!: DOMRect;
  public viewportWidth = innerWidth;
  private readonly _permissionsStore = inject(PermissionsStore);
  /** the apps the user may see */
  public readonly real: AppSource[] = corpus.apps.filter(
    (appSource) => appSource.id !== 'all' && this._permissionsStore.canSeeApp(appSource.id),
  );
  public readonly realIds = this.real.map((appSource) => appSource.id);
  public readonly $searchTerm = signal('');
  public readonly $selectedAppIds = signal<string[]>([]);
  public readonly $list = computed(() =>
    this.real.filter((appSource) => appSource.name.toLowerCase().includes(this.$searchTerm().toLowerCase())),
  );
  public readonly $allOn = computed(() => this.$selectedAppIds().length === this.real.length);
  public readonly infinite = new Infinite<AppSource>(
    () => this.$list(),
    () => this.$searchTerm(),
    12,
  );
  public readonly $label = computed(() => {
    const selectedAppIds = this.$selectedAppIds();
    return !selectedAppIds.length
      ? 'בחר לפחות אפליקציה אחת'
      : this.$allOn()
        ? 'הצג את כל האפליקציות'
        : selectedAppIds.length === 1
          ? 'הצג את ' + corpus.appById[selectedAppIds[0]].name
          : 'הצג ' + selectedAppIds.length + ' אפליקציות יחד';
  });
  public atLeastEight = (value: number) => Math.max(8, value);
  public ngOnInit(): void {
    this.rect = this.$anchor().getBoundingClientRect();
    const currentList = appList(this.$currentAppId());
    this.$selectedAppIds.set(currentList === null ? this.realIds : currentList);
  }
  public toggle(id: string): void {
    this.$selectedAppIds.update((selectedAppIds) =>
      selectedAppIds.includes(id) ? selectedAppIds.filter((appId) => appId !== id) : [...selectedAppIds, id],
    );
  }
  public userCount = (id: string) => corpus.subjects.filter((subject: any) => subject.appIds.includes(id)).length;
  public apply(): void {
    this.pick.emit(this.$allOn() ? 'all' : appKey(this.$selectedAppIds()));
    this.closed.emit();
  }
  public ngOnDestroy(): void {
    this.infinite.destroy();
  }
}
