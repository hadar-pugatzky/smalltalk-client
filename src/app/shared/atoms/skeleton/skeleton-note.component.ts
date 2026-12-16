import { Component, ChangeDetectionStrategy, input } from '@angular/core';

/** Atom · spinner + caption ("loading more…") */
@Component({
  selector: 'app-skeleton-note',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skeleton-note.component.scss',
  templateUrl: './skeleton-note.component.html',
})
export class SkeletonNoteComponent {
  public readonly $text = input('', { alias: 'text' });
}
