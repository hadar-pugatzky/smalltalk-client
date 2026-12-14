import { ChangeDetectionStrategy, Component, OnDestroy, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { D, appKey, appList } from '@core/data/corpus.db';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { InfSentinelComponent, Infinite } from '../infinite/infinite-scroll.component';
import { AppSource } from '@core/models/corpus.types';

/** Molecule · multi-select app scope dropdown */
@Component({
  selector: 'st-app-picker',
  standalone: true,
  imports: [FormsModule, IconComponent, AvatarComponent, PortalDirective, OutsideDirective, InfSentinelComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  template: ` <div
    stPortal
    class="dd dd-app"
    [style.top.px]="r.bottom + 6"
    [style.right.px]="max8(vw - r.right)"
    (pointerdown)="$event.stopPropagation()"
    (stOutside)="closed.emit()"
  >
    <div class="dd-srch">
      <input
        autofocus
        placeholder="חיפוש אפליקציה…"
        [ngModel]="q()"
        (ngModelChange)="q.set($event)"
        (keydown.enter)="sel().length && apply()"
      />
    </div>
    @if (!q()) {
      <div
        class="dd-app-item"
        [class.on]="allOn()"
        (click)="sel.set(allOn() ? [] : realIds)"
      >
        <span
          class="ap-ck"
          [class.on]="allOn()"
          [class.mid]="!allOn() && sel().length"
        >
          @if (allOn()) {
            <svg
              st-icon
              name="check"
              [size]="13"
            ></svg>
          } @else if (sel().length) {
            <i></i>
          }
        </span>
        <div
          st-avatar
          letter="∗"
          color="#008069"
          [size]="28"
          square
          [fontSize]="13"
        ></div>
        <span class="nm">כל האפליקציות</span>
        <span class="ct">{{ sel().length && !allOn() ? sel().length + ' מתוך ' + real.length : real.length }}</span>
      </div>
      <div class="ap-sep"></div>
    }
    <div class="ap-list scroll">
      @for (a of inf.shown(); track a.id) {
        <div
          class="dd-app-item"
          [class.on]="sel().includes(a.id)"
          (click)="toggle(a.id)"
        >
          <span
            class="ap-ck"
            [class.on]="sel().includes(a.id)"
          >
            @if (sel().includes(a.id)) {
              <svg
                st-icon
                name="check"
                [size]="13"
              ></svg>
            }
          </span>
          <div
            st-avatar
            [letter]="a.letter"
            [color]="a.color"
            [size]="28"
            square
            [fontSize]="13"
          ></div>
          <span class="nm">{{ a.name }}</span>
          <button
            class="ap-only"
            [title]="'הצג רק את ' + a.name"
            (click)="$event.stopPropagation(); pick.emit(a.id); closed.emit()"
          >
            רק זו
          </button>
          <span class="ct">{{ nUsers(a.id) }} משתמשים</span>
        </div>
      }
      <st-inf-sentinel [inf]="inf" />
    </div>
    <div class="ap-foot">
      <div class="ap-note">
        <svg
          st-icon
          name="info"
          [size]="14"
        ></svg
        ><span>אין חפיפה בין משתמשי האפליקציות. בבחירה מרובה כל משתמש, צ׳אט ותוצאה מסומנים באפליקציה שממנה הגיעו.</span>
      </div>
      <button
        class="dd-apply"
        [disabled]="!sel().length"
        (click)="apply()"
      >
        {{ lbl() }}
      </button>
      <div class="ap-adm">
        <svg
          st-icon
          name="shield"
          [size]="13"
        ></svg>
        מנהל — גישה לכל האפליקציות
      </div>
    </div>
  </div>`,
})
export class AppPickerComponent implements OnDestroy {
  readonly anchor = input.required<HTMLElement>();
  readonly current = input.required<string>();
  readonly pick = output<string>();
  readonly closed = output<void>();
  r!: DOMRect;
  vw = innerWidth;
  readonly real: AppSource[] = D.apps.filter((a) => a.id !== 'all');
  readonly realIds = this.real.map((a) => a.id);
  readonly q = signal('');
  readonly sel = signal<string[]>([]);
  readonly list = computed(() => this.real.filter((a) => a.name.toLowerCase().includes(this.q().toLowerCase())));
  readonly allOn = computed(() => this.sel().length === this.real.length);
  readonly inf = new Infinite<AppSource>(
    () => this.list(),
    () => this.q(),
    12,
  );
  readonly lbl = computed(() => {
    const s = this.sel();
    return !s.length
      ? 'בחר לפחות אפליקציה אחת'
      : this.allOn()
        ? 'הצג את כל האפליקציות'
        : s.length === 1
          ? 'הצג את ' + D.appById[s[0]].name
          : 'הצג ' + s.length + ' אפליקציות יחד';
  });
  max8 = (v: number) => Math.max(8, v);
  ngOnInit(): void {
    this.r = this.anchor().getBoundingClientRect();
    const l0 = appList(this.current());
    this.sel.set(l0 === null ? this.realIds : l0);
  }
  toggle(id: string): void {
    this.sel.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }
  nUsers = (id: string) => D.subjects.filter((s: any) => s.appIds.includes(id)).length;
  apply(): void {
    this.pick.emit(this.allOn() ? 'all' : appKey(this.sel()));
    this.closed.emit();
  }
  ngOnDestroy(): void {
    this.inf.destroy();
  }
}
