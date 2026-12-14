import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { D } from '@core/data/corpus.db';
import { stCopy } from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';

/** Molecule · share-link panel — the URL carries every active search */
@Component({
  selector: 'st-link-panel',
  standalone: true,
  imports: [IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  template: ` <div
    class="dd dd-link"
    [style.top.px]="r.bottom + 6"
    [style.left.px]="left"
    (stOutside)="closed.emit()"
  >
    <div class="lk-h">קישור למצב הנוכחי</div>
    <div class="lk-url">
      <input
        readonly
        [value]="url"
        dir="ltr"
        (focus)="$any($event.target).select()"
      />
      <button (click)="copy()">
        <svg
          st-icon
          name="copy"
          [size]="14"
        ></svg>
        העתק
      </button>
    </div>
    @if (rows.length) {
      <div class="lk-rows">
        @for (x of rows; track $index) {
          <div class="lk-row">
            <svg
              st-icon
              [name]="x[0]"
              [size]="13"
            ></svg
            ><span class="lk-k">{{ x[1] }}</span
            ><bdi class="lk-v">{{ x[2] }}</bdi>
          </div>
        }
      </div>
    } @else {
      <div class="lk-empty">אין חיפוש פעיל · הקישור יפתח את המסך הראשי</div>
    }
  </div>`,
})
export class LinkPanelComponent {
  readonly anchor = input.required<HTMLElement>();
  readonly closed = output<void>();
  private store = inject(AppStore);
  r!: DOMRect;
  left = 8;
  url = location.href;
  rows: string[][] = [];
  ngOnInit(): void {
    this.r = this.anchor().getBoundingClientRect();
    this.left = Math.max(8, Math.min(this.r.left, innerWidth - Math.min(380, innerWidth - 16) - 8));
    const s = this.store.st(),
      rows: string[][] = [];
    if (s.cxRan)
      rows.push(['filter', 'חיפוש מורכב / כללי', s.gsearch || (s.cx && (s.cx as any).name) || 'שאילתה פעילה']);
    if (s.appId && s.appId !== 'none')
      rows.push(['globe', 'אפליקציה', s.appId === 'all' ? 'כל האפליקציות' : (D.appById[s.appId] || ({} as any)).name]);
    if (s.usrSearch) rows.push(['search', 'חיפוש משתמשים', s.usrSearch]);
    if (s.subjectId) rows.push(['user', 'משתמש', (D.subjectById[s.subjectId] || ({} as any)).name]);
    if (s.listSearch) rows.push(['search', 'חיפוש צ׳אטים', s.listSearch]);
    if (s.activeChat) rows.push(['msgmatch', 'צ׳אט', (D.chatById[s.activeChat] || ({} as any)).title]);
    if (s.chatSearchOpen && s.chatSearch) rows.push(['search', 'חיפוש בצ׳אט', s.chatSearch]);
    this.rows = rows;
  }
  copy(): void {
    stCopy(this.url);
    this.store.dispatch({ type: 'TOAST', text: 'הקישור הועתק · פתיחתו תשחזר את החיפוש', icon: 'link' });
    this.closed.emit();
  }
}
