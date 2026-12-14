import { Component, ChangeDetectionStrategy, inject, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkelNoteComponent } from '@shared/atoms/skeleton/skel-note.component';
import { SearchCardComponent } from './search-card.component';
import { AppStore } from '@core/state/app.store';
import { TEAM_SEARCHES } from '@core/domain/saved-searches.model';
import { skW, skelOwner } from '@core/ui-state/skeleton-clock.util';
import { Infinite } from '@shared/molecules/infinite/infinite-scroll.component';

/** Organism · saved searches & queues section */
@Component({
  selector: 'st-searches-section',
  standalone: true,
  imports: [IconComponent, FormsModule, NgTemplateOutlet, SkelComponent, SkelNoteComponent, SearchCardComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './searches-section.component.scss',
  templateUrl: './searches-section.component.html',
})
export class SearchesSectionComponent {
  readonly store = inject(AppStore);
  readonly TEAM = TEAM_SEARCHES;
  skW = skW;
  rng = (n: number) => Array.from({ length: n }, (_, i) => i);
  readonly scope = signal<'mine' | 'team'>('mine');
  readonly favOnly = signal(false);
  readonly qtext = signal('');
  readonly teamPins = signal<string[]>([]);
  readonly nActiveQ = computed(() => (this.store.st().queues || []).filter((q: any) => q.active).length);
  readonly rows = computed<any[]>(() => {
    const mine = this.scope() !== 'team',
      t = this.qtext().trim(),
      pins = this.teamPins(),
      fav = this.favOnly();
    return (mine ? this.store.st().savedSearches : TEAM_SEARCHES)
      .filter((s: any) => !fav || (mine ? !!s.pinned : pins.includes(s.id)))
      .filter((s: any) => !t || (s.name + ' ' + (s.note || '')).includes(t));
  });
  readonly resetKey = computed(() => this.scope() + '|' + this.favOnly() + '|' + this.qtext().trim());
  readonly inf = new Infinite<any>(
    () => this.rows(),
    () => this.resetKey(),
    15,
    15,
  );
  loading = () => skelOwner('sq', this.resetKey(), 650);
  isFav = (s: any) => (this.scope() !== 'team' ? !!s.pinned : this.teamPins().includes(s.id));
  pin(s: any): void {
    if (this.scope() !== 'team') this.store.dispatch({ type: 'PIN_SEARCH', id: s.id });
    else this.teamPins.update((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]));
  }
  onScroll(e: Event): void {
    const el = e.target as HTMLElement;
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 500) this.inf.request();
  }
}
