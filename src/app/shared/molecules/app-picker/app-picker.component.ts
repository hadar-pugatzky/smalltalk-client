import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, input, output, signal } from '@angular/core';
import { PermissionsStore } from '@core/state/permissions.store';
import { FormsModule } from '@angular/forms';
import { AppsStore } from '@core/state/apps.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { InfiniteSentinelComponent, Infinite } from '../infinite/infinite-scroll.component';
import { AppSource } from '@core/types/chat.types';

/** Molecule · app dropdown: one app at a time, a click chooses it and closes */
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
  private readonly _appsStore = inject(AppsStore);
  /** the apps the user may see */
  public readonly real: AppSource[] = this._appsStore
    .apps()
    .filter((appSource) => appSource.id !== 'all' && this._permissionsStore.canSeeApp(appSource.id));
  public readonly $searchTerm = signal('');
  public readonly $list = computed(() =>
    this.real.filter((appSource) => appSource.name.toLowerCase().includes(this.$searchTerm().toLowerCase())),
  );
  public readonly infinite = new Infinite<AppSource>(
    () => this.$list(),
    () => this.$searchTerm(),
    12,
  );
  public atLeastEight = (value: number) => Math.max(8, value);
  public ngOnInit(): void {
    this.rect = this.$anchor().getBoundingClientRect();
  }
  public userCount = (id: string) => this._appsStore.userCounts()[id] ?? 0;
  public choose(appId: string): void {
    this.pick.emit(appId);
    this.closed.emit();
  }
  /** Enter in the search field chooses the first match */
  public chooseFirst(): void {
    const firstApp = this.$list()[0];
    if (this.$searchTerm() && firstApp) {
      this.choose(firstApp.id);
    }
  }
  public ngOnDestroy(): void {
    this.infinite.destroy();
  }
}
