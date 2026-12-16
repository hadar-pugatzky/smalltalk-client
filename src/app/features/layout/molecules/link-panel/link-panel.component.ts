import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { corpus } from '@core/data/corpus.db';
import { copyText } from '@core/domain/query.engine';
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
  public rect!: DOMRect;
  public left = 8;
  public url = location.href;
  public rows: string[][] = [];
  public ngOnInit(): void {
    this.rect = this.$anchor().getBoundingClientRect();
    this.left = Math.max(8, Math.min(this.rect.left, innerWidth - Math.min(380, innerWidth - 16) - 8));
    const appState = this._store.$state(),
      rows: string[][] = [];
    if (appState.complexSearchRun) {
      rows.push([
        'filter',
        'חיפוש מורכב / כללי',
        appState.globalSearch || (appState.complexQuery && (appState.complexQuery as any).name) || 'שאילתה פעילה',
      ]);
    }
    if (appState.appId && appState.appId !== 'none') {
      rows.push([
        'globe',
        'אפליקציה',
        appState.appId === 'all' ? 'כל האפליקציות' : (corpus.appById[appState.appId] || ({} as any)).name,
      ]);
    }
    if (appState.usersSearch) {
      rows.push(['search', 'חיפוש משתמשים', appState.usersSearch]);
    }
    if (appState.subjectId) {
      rows.push(['user', 'משתמש', (corpus.subjectById[appState.subjectId] || ({} as any)).name]);
    }
    if (appState.listSearch) {
      rows.push(['search', 'חיפוש צ׳אטים', appState.listSearch]);
    }
    if (appState.activeChat) {
      rows.push(['msgmatch', 'צ׳אט', (corpus.chatById[appState.activeChat] || ({} as any)).title]);
    }
    if (appState.chatSearchOpen && appState.chatSearch) {
      rows.push(['search', 'חיפוש בצ׳אט', appState.chatSearch]);
    }
    this.rows = rows;
  }
  public copy(): void {
    copyText(this.url);
    this._store.dispatch({ type: 'TOAST', text: 'הקישור הועתק · פתיחתו תשחזר את החיפוש', icon: 'link' });
    this.closed.emit();
  }
}
