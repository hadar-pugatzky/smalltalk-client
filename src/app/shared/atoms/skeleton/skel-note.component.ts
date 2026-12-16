import { Component, ChangeDetectionStrategy, input } from '@angular/core';

/** Atom · spinner + caption ("loading more…") */
@Component({
  selector: 'app-skel-note',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skel-note.component.scss',
  templateUrl: './skel-note.component.html',
})
export class SkelNoteComponent {
  public readonly $text = input('', { alias: 'text' });
}
