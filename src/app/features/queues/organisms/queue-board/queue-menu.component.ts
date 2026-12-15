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
  public readonly store = inject(AppStore);
  public readonly anchor = input.required<HTMLElement>();
  public readonly closed = output<void>();
  public readonly r = computed(() => this.anchor().getBoundingClientRect());
  public readonly left = computed(() => Math.max(8, Math.min(this.r().left, window.innerWidth - 368)));
  public readonly qs = computed(() => STQ.active(this.store.st() as any));
  public readonly mine = computed(() => this.qs().filter((q) => q.mine));
  public readonly team = computed(() => this.qs().filter((q) => !q.mine));
  public readonly total = computed(() => STQ.total(this.store.st() as any));
  public pendN = (id: string) => STQ.pend(this.store.st() as any, id).length;
  public go(q: string | null): void {
    this.store.dispatch({ type: 'OPEN_Q', q });
    this.closed.emit();
  }
  public maybeClose(e: Event): void {
    if (!this.anchor().contains(e.target as Node)) this.closed.emit();
  }
}
