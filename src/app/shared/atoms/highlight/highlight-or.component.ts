import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HighlightComponent } from './highlight.component';
import { MultiHighlightComponent } from './multi-highlight.component';

/** Atom · in-chat search highlight when searching, else the complex-search terms, else plain text */
@Component({
  selector: 'app-highlight-or',
  standalone: true,
  imports: [HighlightComponent, MultiHighlightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './highlight-or.component.scss',
  templateUrl: './highlight-or.component.html',
})
export class HighlightOrComponent {
  public readonly $text = input('', { alias: 'text' });
  public readonly $searchTerm = input('', { alias: 'searchTerm' });
  public readonly $current = input(-1, { alias: 'current' });
  public readonly $base = input(0, { alias: 'base' });
  public readonly $terms = input<string[]>([], { alias: 'terms' });
}
