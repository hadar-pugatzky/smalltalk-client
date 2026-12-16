import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { D } from '@core/data/corpus.db';
import { stCopy } from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';

/** Molecule · share-link panel — the URL carries every active search */
@Component({
  selector: 'app-link-panel',
  standalone: true,
  imports: [IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './link-panel.component.html',
  styleUrl: './link-panel.component.scss',
})
export class LinkPanelComponent {
  public readonly $anchor = input.required<HTMLElement>({ alias: 'anchor' });
  public readonly closed = output<void>();
  private _store = inject(AppStore);
  public r!: DOMRect;
  public left = 8;
  public url = location.href;
  public rows: string[][] = [];
  public ngOnInit(): void {
    this.r = this.$anchor().getBoundingClientRect();
    this.left = Math.max(8, Math.min(this.r.left, innerWidth - Math.min(380, innerWidth - 16) - 8));
    const s = this._store.$st(),
      rows: string[][] = [];
    if (s.cxRan) {
      rows.push(['filter', 'חיפוש מורכב / כללי', s.gsearch || (s.cx && (s.cx as any).name) || 'שאילתה פעילה']);
    }
    if (s.appId && s.appId !== 'none') {
      rows.push(['globe', 'אפליקציה', s.appId === 'all' ? 'כל האפליקציות' : (D.appById[s.appId] || ({} as any)).name]);
    }
    if (s.usrSearch) {
      rows.push(['search', 'חיפוש משתמשים', s.usrSearch]);
    }
    if (s.subjectId) {
      rows.push(['user', 'משתמש', (D.subjectById[s.subjectId] || ({} as any)).name]);
    }
    if (s.listSearch) {
      rows.push(['search', 'חיפוש צ׳אטים', s.listSearch]);
    }
    if (s.activeChat) {
      rows.push(['msgmatch', 'צ׳אט', (D.chatById[s.activeChat] || ({} as any)).title]);
    }
    if (s.chatSearchOpen && s.chatSearch) {
      rows.push(['search', 'חיפוש בצ׳אט', s.chatSearch]);
    }
    this.rows = rows;
  }
  public copy(): void {
    stCopy(this.url);
    this._store.dispatch({ type: 'TOAST', text: 'הקישור הועתק · פתיחתו תשחזר את החיפוש', icon: 'link' });
    this.closed.emit();
  }
}
