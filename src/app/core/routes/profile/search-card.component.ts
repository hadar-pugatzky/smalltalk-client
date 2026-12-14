import {
  Component,
  ChangeDetectionStrategy,
  inject,
  input,
  output,
  signal,
  viewChild,
  ElementRef,
  computed,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { SwitchComponent } from './switch.component';
import { SearchChipsComponent } from './search-chips.component';
import { AppStore } from '@core/state/app.store';
import { D } from '@core/data/corpus.db';
import { analyst } from '@core/domain/saved-searches.model';
import { STQ } from '@core/domain/queues.model';

/** Molecule · one saved-search card */
@Component({
  selector: 'st-search-card',
  standalone: true,
  imports: [IconComponent, FormsModule, AppStackComponent, SwitchComponent, SearchChipsComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './search-card.component.scss',
  templateUrl: './search-card.component.html',
})
export class SearchCardComponent {
  readonly store = inject(AppStore);
  readonly D = D;
  readonly sv = input.required<any>();
  readonly mine = input(true);
  readonly pinned = input(false);
  readonly pin = output<void>();
  readonly rename = signal(false);
  readonly nameDraft = signal('');
  private ri = viewChild<ElementRef<HTMLInputElement>>('ri');
  readonly owner = computed(() => (this.mine() ? null : analyst(this.sv().owner)));
  readonly queue = computed<any>(
    () => (this.store.st().queues || []).find((x: any) => x.searchId === this.sv().id) || null,
  );
  readonly nPend = computed(() => {
    const q = this.queue();
    return q && q.active ? STQ.pend(this.store.st() as any, q.id).length : 0;
  });
  startRename(): void {
    this.nameDraft.set(this.sv().name);
    this.rename.set(true);
    setTimeout(() => this.ri()?.nativeElement.focus());
  }
  doRename(): void {
    this.store.dispatch({ type: 'RENAME_SEARCH', id: this.sv().id, name: this.nameDraft().trim() || this.sv().name });
    this.rename.set(false);
  }
  toggleQ(): void {
    this.store.dispatch({ type: 'TOGGLE_QUEUE', search: this.sv() });
  }
  copyMine(): void {
    const s = this.sv();
    this.store.dispatch({
      type: 'SAVE_SEARCH',
      search: { ...s, name: s.name + ' — עותק שלי', shared: false, owner: 'me', subs: 0 },
    });
  }
}
