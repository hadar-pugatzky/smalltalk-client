import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, input, signal } from '@angular/core';
import { STQ } from '@core/domain/queues.model';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';

/** Organism · permanent side navigation (pages + first saved searches) */
@Component({
  selector: 'st-nav-drawer',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <nav
    class="navdrawer"
    [class.mini]="mini()"
    [style.flex-basis.px]="mini() || !w() ? null : w()"
    [style.width.px]="mini() || !w() ? null : w()"
  >
    <div class="nd-brand">
      <div
        class="brand"
        role="button"
        title="איפוס הבחירה — כל האפליקציות, ללא משתמש וצ׳אט"
        (click)="store.dispatch({ type: 'RESET_ALL' })"
      >
        <div class="brand-mark">
          <svg
            st-icon
            name="globe"
            [size]="20"
          ></svg>
        </div>
        <div class="brand-name nd-l">Smalltalk</div>
      </div>
    </div>
    <div class="nd-items">
      @for (it of items(); track it.page) {
        <button
          [title]="mini() ? it.label : ''"
          class="nd-item"
          [class.on]="it.match.includes(s().page)"
          (click)="store.dispatch({ type: 'SET', page: it.page })"
        >
          <svg
            st-icon
            [name]="it.icon"
            [size]="19"
          ></svg>
          <span class="nd-l">{{ it.label }}</span>
          @if (it.load && !loaded()) {
            <span
              class="nd-n ld"
              aria-label="טוען"
              ><i></i
            ></span>
          } @else if (it.n > 0) {
            <span
              class="nd-n"
              [class.in]="it.load"
              >{{ it.n }}</span
            >
          }
        </button>
      }
    </div>
    @if (s().savedSearches.length > 0) {
      <div class="nd-sec">
        <div
          class="nd-sec-t"
          role="heading"
          aria-level="2"
        >
          <svg
            st-icon
            name="star"
            [size]="12"
          ></svg
          ><span>חיפושים שמורים</span>
        </div>
        @for (x of s().savedSearches.slice(0, 4); track x.id) {
          <button
            class="nd-sub"
            [title]="'הרץ את החיפוש “' + x.name + '”'"
            (click)="store.dispatch({ type: 'LOAD_SEARCH', search: x })"
          >
            <svg
              st-icon
              name="search"
              [size]="14"
            ></svg
            ><span>{{ x.name }}</span>
          </button>
        }
      </div>
    }
    <div style="flex:1"></div>
  </nav>`,
})
export class NavDrawerComponent implements OnDestroy {
  readonly store = inject(AppStore);
  readonly mini = input(false);
  readonly w = input<number>(0);
  readonly loaded = signal(false);
  private t = setTimeout(() => this.loaded.set(true), 900 + Math.random() * 900);
  readonly s = computed(() => this.store.st());
  readonly items = computed(() => [
    { page: 'chats', match: ['chats'], icon: 'home', label: 'עמוד ראשי', n: 0, load: false },
    { page: 'profile', match: ['profile', 'alerts'], icon: 'user', label: 'הפרופיל שלי', n: 0, load: false },
    { page: 'queues', match: ['queues'], icon: 'queue', label: 'תורים', n: STQ.total(this.s()), load: true },
  ]);
  ngOnDestroy(): void {
    clearTimeout(this.t);
  }
}
