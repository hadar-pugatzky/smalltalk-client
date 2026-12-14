import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HighlightComponent } from './highlight.component';
import { MultiHighlightComponent } from './multi-highlight.component';

/** Atom · in-chat search highlight when searching, else the complex-search terms, else plain text */
@Component({
  selector: 'st-hl-or',
  standalone: true,
  imports: [HighlightComponent, MultiHighlightComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@if (search()) {
      <st-hl
        [text]="text()"
        [query]="search()"
        [current]="current()"
        [base]="base()"
      />
    } @else if (terms()?.length) {
      <st-mhl
        [text]="text()"
        [terms]="terms()"
      />
    } @else {
      {{ text() }}
    }`,
})
export class HlOrComponent {
  readonly text = input('');
  readonly search = input('');
  readonly current = input(-1);
  readonly base = input(0);
  readonly terms = input<string[]>([]);
}
