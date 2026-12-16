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
import { D, appHas, appMulti, chatInRange } from '@core/data/corpus.db';
import { Nick } from '@core/domain/nickname.util';
import { stNameMenu } from '@core/domain/name-menu.util';
import { AppStore } from '@core/state/app.store';
import { searchSkel, skelOwner } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightComponent } from '@shared/atoms/highlight/highlight.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { SkelSubjectRowsComponent } from '@shared/molecules/skeletons/skel-subject-rows.component';
import { InfSentinelComponent, Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { SK_MS } from '@core/consts/skeleton-clock.consts';
import { SUBJ_SORTS } from '@features/chats/consts/subject-list.consts';

/** Organism · subject (target user) selection pane — search, sort, scored rows, pins, per-app groups */
@Component({
  selector: 'app-subject-list',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    HighlightComponent,
    PersonNameComponent,
    SkelSubjectRowsComponent,
    InfSentinelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './subject-list.component.scss',
  templateUrl: './subject-list.component.html',
})
export class SubjectListComponent implements OnDestroy {
  public readonly store = inject(AppStore);
  public readonly sorts = SUBJ_SORTS;
  public readonly $s = computed(() => this.store.$st());
  public readonly $q = computed(() => this.$s().usrSearch || '');
  public readonly $sort = signal('recent');
  public readonly $noApp = computed(() => this.$s().appId === 'none');
  public readonly $multi = computed(() => appMulti(this.$s().appId));
  public readonly $pins = computed(() => this.$s().pinUsers || []);
  public readonly $appF = signal<string[]>([]);
  private _ord = D.apps.map((a) => a.id);
  public app = (a: string) => D.appById[a];

  public nChatsIn = (x: any) =>
    x.chatIds.filter((id: string) => {
      const c = D.chatById[id];
      return c && appHas(this.$s().appId, c.appId) && chatInRange(c, this.$s().range);
    }).length;
  public readonly $pool = computed(() => {
    const s = this.$s();
    if (this.$noApp()) {
      return [];
    }
    s.range;
    return D.subjects.filter((x: any) => x.appIds.some((a: string) => appHas(s.appId, a)) && this.nChatsIn(x) > 0);
  });
  public readonly $rows = computed(() => {
    Nick.version();
    const term = this.$q().trim().toLowerCase(),
      isMulti = this.$multi(),
      appF = this.$appF(),
      sort = this.$sort(),
      pins = this.$pins(),
      ord = this._ord;
    const list: any[] = (
      term
        ? this.$pool().filter((x: any) =>
            (x.name + ' ' + (x.origName || '') + ' ' + x.phone).toLowerCase().includes(term),
          )
        : this.$pool().slice()
    ).filter((x: any) => !(isMulti && appF.length) || appF.includes(x.appIds[0]));
    if (sort === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'he'));
    } else if (sort === 'recent') {
      list.sort((a, b) => (b.lastIso || '').localeCompare(a.lastIso || ''));
    } else {
      list.sort((a, b) => this.nChatsIn(b) - this.nChatsIn(a));
    }
    if (isMulti) {
      list.sort((a, b) => ord.indexOf(a.appIds[0]) - ord.indexOf(b.appIds[0]));
    }
    const rank = (x: any) => {
      const i = pins.indexOf(x.id);
      return i < 0 ? 1e6 : i;
    };
    list.sort((a, b) => rank(a) - rank(b));
    return list;
  });
  public readonly $nPin = computed(() => this.$rows().filter((x) => this.$pins().includes(x.id)).length);
  private _qLoading = searchSkel(() => this.$q());
  public readonly $loading = computed(
    () =>
      skelOwner(
        'usr',
        this.$s().appId + '|' + this.$sort() + '|' + JSON.stringify(this.$s().range || null),
        SK_MS.usr,
      ) || this._qLoading(),
  );
  public readonly $top = computed(() => Math.max(1, ...this.$pool().map((x: any) => x.nMsgs)));
  public readonly $sel = computed(() => (this.$s().subjectId ? D.subjectById[this.$s().subjectId!] : null));
  public readonly inf = new Infinite<any>(
    () => this.$rows(),
    () =>
      this.$q() +
      '|' +
      this.$sort() +
      '|' +
      this.$s().appId +
      '|' +
      this.$appF().join(',') +
      '|' +
      JSON.stringify(this.$s().range || null),
    20,
  );

  constructor() {
    effect(() => {
      this.$s().appId;
      untracked(() => this.$appF.set([]));
    });
  }
  public setQ(v: string): void {
    this.store.dispatch({ type: 'SET', usrSearch: v });
  }
  public barW = (x: any) => Math.max(5, Math.round((100 * x.nMsgs) / this.$top()));
  public grpHead(i: number): any {
    const rows = this.$rows(),
      np = this.$nPin();
    if (!this.$multi() || i < np) {
      return null;
    }
    const ga = rows[i]?.appIds[0];
    return i === np || rows[i - 1].appIds[0] !== ga ? D.appById[ga] : null;
  }
  public grpN = (id: string) =>
    this.$rows()
      .slice(this.$nPin())
      .filter((x) => x.appIds[0] === id).length;
  public origHit(x: any): boolean {
    const t = this.$q().trim().toLowerCase(),
      o = x.origBase || '';
    return !!t && !!x.nick && !(x.baseName || '').toLowerCase().includes(t) && o.toLowerCase().includes(t);
  }
  public menu(e: MouseEvent, id: string, pin: boolean): void {
    const extra = [
      {
        icon: 'pin',
        label: pin ? 'בטל הצמדה' : 'הצמד לראש הרשימה',
        onClick: () => this.store.dispatch({ type: 'TOGGLE_PIN_USER', id }),
      },
    ];
    if (!stNameMenu(e, id, extra)) {
      e.preventDefault();
      this.store.dispatch({ type: 'TOGGLE_PIN_USER', id });
    }
  }
  public ngOnDestroy(): void {
    this.inf.destroy();
  }
}
