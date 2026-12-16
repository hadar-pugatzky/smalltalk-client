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
import { corpus, appHas, appMulti, chatInRange } from '@core/data/corpus.db';
import { Nickname } from '@core/domain/nickname.util';
import { openNameMenu } from '@core/domain/name-menu.util';
import { AppStore } from '@core/state/app.store';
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
  public readonly sorts = SUBJECT_SORTS;
  public readonly $state = computed(() => this.store.$state());
  public readonly $searchTerm = computed(() => this.$state().usrSearch || '');
  public readonly $sort = signal('recent');
  public readonly $noApp = computed(() => this.$state().appId === 'none');
  public readonly $multi = computed(() => appMulti(this.$state().appId));
  public readonly $pins = computed(() => this.$state().pinUsers || []);
  public readonly $appFilter = signal<string[]>([]);
  private _order = corpus.apps.map((appSource) => appSource.id);
  public app = (appId: string) => corpus.appById[appId];

  public chatCountIn = (subject: any) =>
    subject.chatIds.filter((id: string) => {
      const chat = corpus.chatById[id];
      return chat && appHas(this.$state().appId, chat.appId) && chatInRange(chat, this.$state().range);
    }).length;
  public readonly $pool = computed(() => {
    const appState = this.$state();
    if (this.$noApp()) {
      return [];
    }
    appState.range;
    return corpus.subjects.filter(
      (subject: any) =>
        subject.appIds.some((id: string) => appHas(appState.appId, id)) && this.chatCountIn(subject) > 0,
    );
  });
  public readonly $rows = computed(() => {
    Nickname.version();
    const searchTerm = this.$searchTerm().trim().toLowerCase(),
      isMulti = this.$multi(),
      appFilter = this.$appFilter(),
      sort = this.$sort(),
      pins = this.$pins(),
      order = this._order;
    const list: any[] = (
      searchTerm
        ? this.$pool().filter((subject: any) =>
            (subject.name + ' ' + (subject.origName || '') + ' ' + subject.phone).toLowerCase().includes(searchTerm),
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
  private _searchTermLoading = searchSkeleton(() => this.$searchTerm());
  public readonly $loading = computed(
    () =>
      skeletonOwner(
        'usr',
        this.$state().appId + '|' + this.$sort() + '|' + JSON.stringify(this.$state().range || null),
        SKELETON_MILLISECONDS.usr,
      ) || this._searchTermLoading(),
  );
  public readonly $top = computed(() => Math.max(1, ...this.$pool().map((subject: any) => subject.nMsgs)));
  public readonly $selection = computed(() =>
    this.$state().subjectId ? corpus.subjectById[this.$state().subjectId!] : null,
  );
  public readonly infinite = new Infinite<any>(
    () => this.$rows(),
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
      this.$state().appId;
      untracked(() => this.$appFilter.set([]));
    });
  }
  public setQuery(value: string): void {
    this.store.dispatch({ type: 'SET', usrSearch: value });
  }
  public barWidth = (subject: any) => Math.max(5, Math.round((100 * subject.nMsgs) / this.$top()));
  public groupHead(index: number): any {
    const rows = this.$rows(),
      pinCount = this.$pinnedCount();
    if (!this.$multi() || index < pinCount) {
      return null;
    }
    const groupAppId = rows[index]?.appIds[0];
    return index === pinCount || rows[index - 1].appIds[0] !== groupAppId ? corpus.appById[groupAppId] : null;
  }
  public groupCount = (id: string) =>
    this.$rows()
      .slice(this.$pinnedCount())
      .filter((row) => row.appIds[0] === id).length;
  public originalHit(subject: any): boolean {
    const searchTerm = this.$searchTerm().trim().toLowerCase(),
      original = subject.origBase || '';
    return (
      !!searchTerm &&
      !!subject.nick &&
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
