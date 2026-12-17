import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { appMulti } from '@core/domain/app-scope.util';
import { Nickname } from '@core/domain/nickname.util';
import { openNameMenu } from '@core/domain/name-menu.util';
import { AppStore } from '@core/state/app.store';
import { AppsStore } from '@core/state/apps.store';
import { UsersStore } from '@core/state/users.store';
import { searchSkeleton, skeletonOwner } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightComponent } from '@shared/atoms/highlight/highlight.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { SkeletonSubjectRowsComponent } from '@shared/molecules/skeletons/skeleton-subject-rows.component';
import { InfiniteSentinelComponent, Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { SKELETON_MILLISECONDS } from '@core/consts/skeleton-clock.consts';
import { SUBJECT_SORTS } from '@features/chats/consts/subject-list.consts';

/** Organism · subject (target user) selection pane — search, sort, scored rows, pins, per-app groups */
@Component({
  selector: 'app-subject-list',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    HighlightComponent,
    PersonNameComponent,
    SkeletonSubjectRowsComponent,
    InfiniteSentinelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './subject-list.component.scss',
  templateUrl: './subject-list.component.html',
})
export class SubjectListComponent implements OnDestroy {
  public readonly store = inject(AppStore);
  private readonly _appsStore = inject(AppsStore);
  private readonly _usersStore = inject(UsersStore);
  public readonly sorts = SUBJECT_SORTS;
  public readonly $state = computed(() => this.store.$state());
  public readonly $searchTerm = computed(() => this.$state().usersSearch || '');
  public readonly $sort = signal('recent');
  public readonly $noApp = computed(() => this.$state().appId === 'none');
  public readonly $multi = computed(() => appMulti(this.$state().appId));
  public readonly $pins = computed(() => this.$state().pinnedUserIds || []);
  public readonly $appFilter = signal<string[]>([]);
  public app = (appId: string) => this._appsStore.appById(appId);

  /** the server counts only the chats in the app scope with a message in the range */
  public chatCountIn = (subject: any) => subject.nChats;
  /** the users of the app scope and range (`UsersStore`, loaded by the effect below) */
  public readonly $pool = computed(() => (this.$noApp() ? [] : this._usersStore.users()));
  public readonly $rows = computed(() => {
    Nickname.version();
    const searchTerm = this.$searchTerm().trim().toLowerCase(),
      isMulti = this.$multi(),
      appFilter = this.$appFilter(),
      sort = this.$sort(),
      pins = this.$pins(),
      order = this._appsStore.applicationOrder();
    const list: any[] = (
      searchTerm
        ? this.$pool().filter((subject: any) =>
            (subject.name + ' ' + (subject.originalName || '') + ' ' + subject.phone)
              .toLowerCase()
              .includes(searchTerm),
          )
        : this.$pool().slice()
    ).filter((subject: any) => !(isMulti && appFilter.length) || appFilter.includes(subject.appIds[0]));
    if (sort === 'name') {
      list.sort((first, second) => first.name.localeCompare(second.name, 'he'));
    } else if (sort === 'recent') {
      list.sort((first, second) => (second.lastIso || '').localeCompare(first.lastIso || ''));
    } else {
      list.sort((first, second) => this.chatCountIn(second) - this.chatCountIn(first));
    }
    if (isMulti) {
      list.sort((first, second) => order.indexOf(first.appIds[0]) - order.indexOf(second.appIds[0]));
    }
    const rank = (subject: any) => {
      const pinIndex = pins.indexOf(subject.id);
      return pinIndex < 0 ? 1e6 : pinIndex;
    };
    list.sort((first, second) => rank(first) - rank(second));
    return list;
  });
  public readonly $pinnedCount = computed(() => this.$rows().filter((row) => this.$pins().includes(row.id)).length);
  /** apps whose group is collapsed (several apps checked): only the group header shows */
  public readonly $collapsedAppIds = signal<string[]>([]);
  /** the apps that have a group in the list, in list order */
  public readonly $groupAppIds = computed(() =>
    this.$multi()
      ? [
          ...new Set(
            this.$rows()
              .slice(this.$pinnedCount())
              .map((row) => row.appIds[0] as string),
          ),
        ]
      : [],
  );
  public readonly $isAllCollapsed = computed(
    () =>
      this.$groupAppIds().length > 0 && this.$groupAppIds().every((appId) => this.$collapsedAppIds().includes(appId)),
  );
  /** the rows to page through: a collapsed group keeps its first row only, which carries the group header */
  public readonly $listed = computed(() => {
    const rows = this.$rows(),
      pinnedCount = this.$pinnedCount(),
      collapsed = this.$collapsedAppIds();
    if (!this.$multi() || !collapsed.length) {
      return rows;
    }
    return rows.filter(
      (row, index) =>
        index < pinnedCount ||
        !collapsed.includes(row.appIds[0]) ||
        index === pinnedCount ||
        rows[index - 1].appIds[0] !== row.appIds[0],
    );
  });
  private _searchTermLoading = searchSkeleton(() => this.$searchTerm());
  public readonly $loading = computed(
    () =>
      skeletonOwner(
        'users',
        this.$state().appId + '|' + this.$sort() + '|' + JSON.stringify(this.$state().range || null),
        SKELETON_MILLISECONDS.users,
      ) ||
      this._searchTermLoading() ||
      this._usersStore.callState() === 'loading',
  );
  public readonly $top = computed(() => Math.max(1, ...this.$pool().map((subject: any) => subject.nMsgs)));
  public readonly $selection = computed(() =>
    this.$state().subjectId ? this._usersStore.userOrPerson(this.$state().subjectId!) : null,
  );
  public readonly infinite = new Infinite<any>(
    () => this.$listed(),
    () =>
      this.$searchTerm() +
      '|' +
      this.$sort() +
      '|' +
      this.$state().appId +
      '|' +
      this.$appFilter().join(',') +
      '|' +
      JSON.stringify(this.$state().range || null),
    20,
  );

  constructor() {
    effect(() => {
      const { appId, range } = this.$state();
      untracked(() => this._usersStore.load(appId, range));
    });
    effect(() => {
      this.$state().appId;
      untracked(() => {
        this.$appFilter.set([]);
        this.$collapsedAppIds.set([]);
      });
    });
  }
  public isCollapsed = (appId: string) => this.$collapsedAppIds().includes(appId);
  public toggleApp(appId: string): void {
    this.$collapsedAppIds.update((collapsed) =>
      collapsed.includes(appId) ? collapsed.filter((id) => id !== appId) : [...collapsed, appId],
    );
  }
  public toggleAllApps(): void {
    this.$collapsedAppIds.set(this.$isAllCollapsed() ? [] : this.$groupAppIds());
  }
  public setQuery(value: string): void {
    this.store.dispatch({ type: 'SET', usersSearch: value });
  }
  public barWidth = (subject: any) => Math.max(5, Math.round((100 * subject.nMsgs) / this.$top()));
  public groupHead(index: number): any {
    const rows = this.$listed(),
      pinCount = this.$pinnedCount();
    if (!this.$multi() || index < pinCount) {
      return null;
    }
    const groupAppId = rows[index]?.appIds[0];
    return index === pinCount || rows[index - 1].appIds[0] !== groupAppId ? this.app(groupAppId) : null;
  }
  public groupCount = (id: string) =>
    this.$rows()
      .slice(this.$pinnedCount())
      .filter((row) => row.appIds[0] === id).length;
  public originalHit(subject: any): boolean {
    const searchTerm = this.$searchTerm().trim().toLowerCase(),
      original = subject.originalBaseName || '';
    return (
      !!searchTerm &&
      !!subject.nickname &&
      !(subject.baseName || '').toLowerCase().includes(searchTerm) &&
      original.toLowerCase().includes(searchTerm)
    );
  }
  public menu(event: MouseEvent, id: string, pin: boolean): void {
    const extra = [
      {
        icon: 'pin',
        label: pin ? 'בטל הצמדה' : 'הצמד לראש הרשימה',
        onClick: () => this.store.dispatch({ type: 'TOGGLE_PIN_USER', id }),
      },
    ];
    if (!openNameMenu(event, id, extra)) {
      event.preventDefault();
      this.store.dispatch({ type: 'TOGGLE_PIN_USER', id });
    }
  }
  public ngOnDestroy(): void {
    this.infinite.destroy();
  }
}
