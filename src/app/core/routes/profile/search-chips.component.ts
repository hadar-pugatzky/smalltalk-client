import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { expressionTokens } from '@core/domain/query.engine';

/** Atom · query expression chips */
@Component({
  selector: 'app-search-chips',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './search-chips.component.scss',
  templateUrl: './search-chips.component.html',
})
export class SearchChipsComponent {
  public readonly $search = input.required<any>({ alias: 'search' });
  public readonly $tokens = computed(() => expressionTokens(this.$search().tree));
}
