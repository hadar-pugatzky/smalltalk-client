import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HighlightComponent } from './highlight.component';
import { MultiHighlightComponent } from './multi-highlight.component';

/** Atom · in-chat search highlight when searching, else the complex-search terms, else plain text */
@Component({
  selector: 'st-hl-or',
  standalone: true,
  imports: [HighlightComponent, MultiHighlightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './highlight-or.component.scss',
  templateUrl: './highlight-or.component.html',
})
export class HlOrComponent {
  public readonly text = input('');
  public readonly search = input('');
  public readonly current = input(-1);
  public readonly base = input(0);
  public readonly terms = input<string[]>([]);
}
