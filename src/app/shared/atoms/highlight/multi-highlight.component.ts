import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { multiHighlight } from '@core/domain/query.engine';

/** Atom · highlights several search terms, one colour per term (`.highlight.term-N`). */
@Component({
  selector: 'app-multi-highlight',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './multi-highlight.component.html',
  styleUrl: './multi-highlight.component.scss',
})
export class MultiHighlightComponent {
  public readonly $text = input<string>('', { alias: 'text' });
  public readonly $terms = input<string[]>([], { alias: 'terms' });
  public readonly $segments = computed(() => multiHighlight(this.$text() || '', this.$terms() || []));
}
