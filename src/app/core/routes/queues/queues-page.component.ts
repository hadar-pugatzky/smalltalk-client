import { ChangeDetectionStrategy, Component } from '@angular/core';
import { QueueBoardComponent } from '@features/queues/organisms/queue-board/queue-board.components';

/** Page · Queues: the saved-search queue board */
@Component({
  selector: 'st-queues-page',
  standalone: true,
  imports: [QueueBoardComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `<div class="qpg"><st-queue-board /></div>`,
})
export class QueuesPageComponent {}
