import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { multiHighlight } from '@core/domain/query.engine';

/** Atom · highlights several search terms, one colour per term (`.hl.term-N`). */
@Component({
  selector: 'st-mhl',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (s of segs(); track $index) {
    @if (s.term != null) {
      <mark [class]="'hl term-' + s.term">{{ s.t }}</mark>
    } @else {
      {{ s.t }}
    }
  }`,
})
export class MultiHighlightComponent {
  readonly text = input<string>('');
  readonly terms = input<string[]>([]);
  readonly segs = computed(() => multiHighlight(this.text() || '', this.terms() || []));
}
