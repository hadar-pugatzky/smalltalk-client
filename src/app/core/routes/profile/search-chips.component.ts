import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { exprTokens } from '@core/domain/query.engine';

/** Atom · query expression chips */
@Component({
  selector: 'app-search-chips',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './search-chips.component.scss',
  templateUrl: './search-chips.component.html',
})
export class SearchChipsComponent {
  public readonly $s = input.required<any>({ alias: 's' });
  public readonly $toks = computed(() => exprTokens(this.$s().tree));
}
