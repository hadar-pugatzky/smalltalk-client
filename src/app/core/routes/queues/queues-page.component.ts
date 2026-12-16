import { ChangeDetectionStrategy, Component } from '@angular/core';
import { QueueBoardComponent } from '@features/queues/organisms/queue-board/queue-board.component';

/** Page · Queues: the saved-search queue board */
@Component({
  selector: 'app-queues-page',
  standalone: true,
  imports: [QueueBoardComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './queues-page.component.scss',
  templateUrl: './queues-page.component.html',
})
export class QueuesPageComponent {}
