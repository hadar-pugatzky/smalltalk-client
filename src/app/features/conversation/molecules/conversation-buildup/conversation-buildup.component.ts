import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BUILDUP_BUBBLES, BUILDUP_STAGGER_S } from '@features/conversation/consts/conversation-buildup.consts';

/** Molecule · the empty conversation pane's animation: chat bubbles of different sizes pop in on both sides and fade away, each "typing". */
@Component({
  selector: 'app-conversation-buildup',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './conversation-buildup.component.scss',
  templateUrl: './conversation-buildup.component.html',
})
export class ConversationBuildupComponent {
  public readonly bubbles = BUILDUP_BUBBLES;
  public readonly stagger = BUILDUP_STAGGER_S;
}
