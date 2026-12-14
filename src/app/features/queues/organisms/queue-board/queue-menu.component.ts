import { Component, ChangeDetectionStrategy, inject, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { NgTemplateOutlet } from '@angular/common';
import { AppStore } from '@core/state/app.store';
import { STQ } from '@core/domain/queues.model';

/** Molecule · top-bar queues quick menu */
@Component({
  selector: 'st-queue-menu',
  standalone: true,
  imports: [IconComponent, OutsideDirective, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './queue-menu.component.scss',
  templateUrl: './queue-menu.component.html',
})
export class QueueMenuComponent {
  readonly store = inject(AppStore);
  readonly anchor = input.required<HTMLElement>();
  readonly closed = output<void>();
  readonly r = computed(() => this.anchor().getBoundingClientRect());
  readonly left = computed(() => Math.max(8, Math.min(this.r().left, window.innerWidth - 368)));
  readonly qs = computed(() => STQ.active(this.store.st() as any));
  readonly mine = computed(() => this.qs().filter((q) => q.mine));
  readonly team = computed(() => this.qs().filter((q) => !q.mine));
  readonly total = computed(() => STQ.total(this.store.st() as any));
  pendN = (id: string) => STQ.pend(this.store.st() as any, id).length;
  go(q: string | null): void {
    this.store.dispatch({ type: 'OPEN_Q', q });
    this.closed.emit();
  }
  maybeClose(e: Event): void {
    if (!this.anchor().contains(e.target as Node)) this.closed.emit();
  }
}
