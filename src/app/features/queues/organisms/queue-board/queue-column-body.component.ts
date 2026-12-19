import { Component, ChangeDetectionStrategy, input, output, TemplateRef } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { NgTemplateOutlet } from '@angular/common';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { QueueGroupRow } from '@features/queues/types/queue-board.types';
import { Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { skeletonWidth } from '@core/ui-state/skeleton-clock.util';

/** Molecule · a queue column body: initial skeleton + paged reveal */
@Component({
  selector: 'app-queue-column-body',
  standalone: true,
  imports: [IconComponent, NgTemplateOutlet, SkeletonComponent, SkeletonNoteComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './queue-column-body.component.scss',
  templateUrl: './queue-column-body.component.html',
})
export class QueueColumnBodyComponent {
  public readonly $groups = input<QueueGroupRow[]>([], { alias: 'groups' });
  public readonly $card = input.required<TemplateRef<any>>({ alias: 'card' });
  public readonly $dense = input(false, { alias: 'dense' });
  public readonly $loading = input(false, { alias: 'loading' });
  /** more items are coming from the server */
  public readonly $loadingMore = input(false, { alias: 'loadingMore' });
  public readonly nearEnd = output<void>();
  public readonly $fade = input(false, { alias: 'fade' });
  public readonly $empty = input('', { alias: 'empty' });
  public readonly $resetKey = input('', { alias: 'resetKey' });
  public readonly infinite = new Infinite<QueueGroupRow>(
    () => this.$groups(),
    () => this.$resetKey(),
    20,
    20,
  );
  public skeletonWidth = skeletonWidth;
  public range = (count: number) => Array.from({ length: count }, (_, index) => index);
  public keyOf = (groupRow: QueueGroupRow) => groupRow.queueId + groupRow.chatId + groupRow.items[0].id;
  public onScroll(event: Event): void {
    const element = event.target as HTMLElement;
    if (!this.$loading() && element.scrollTop + element.clientHeight >= element.scrollHeight - 240) {
      this.infinite.request();
      this.nearEnd.emit();
    }
  }
}
