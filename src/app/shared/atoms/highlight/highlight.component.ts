import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { indexesOf } from '@core/domain/text-scan.util';
import { HighlightPart } from '@shared/types/highlight.types';

/** split `text` on case-insensitive occurrences of `query`; matches carry a running index from `base` */
export function highlightParts(text: string, query: string, base = 0): HighlightPart[] {
  if (!query || !text) {
    return [{ t: text || '' }];
  }
  const needle = query.trim();
  if (!needle) {
    return [{ t: text }];
  }
  const out: HighlightPart[] = [],
    lower = text.toLowerCase(),
    lowerNeedle = needle.toLowerCase();
  const end = indexesOf(lower, lowerNeedle).reduce((lastEnd, found, index) => {
    if (found > lastEnd) {
      out.push({ t: text.slice(lastEnd, found) });
    }
    out.push({ t: text.slice(found, found + needle.length), m: true, idx: base + index });
    return found + needle.length;
  }, 0);
  if (end < text.length) {
    out.push({ t: text.slice(end) });
  }
  return out;
}
export function countMatches(text: string, query: string): number {
  if (!query || !text) {
    return 0;
  }
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return 0;
  }
  return indexesOf(text.toLowerCase(), needle).length;
}

/** Atom · highlights the in-chat search term (bright yellow), marking the current hit. */
@Component({
  selector: 'app-highlight',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './highlight.component.html',
  styleUrl: './highlight.component.scss',
})
export class HighlightComponent {
  public readonly $text = input<string>('', { alias: 'text' });
  public readonly $query = input<string>('', { alias: 'query' });
  public readonly $current = input<number>(-1, { alias: 'current' });
  public readonly $base = input<number>(0, { alias: 'base' });
  public readonly $parts = computed(() => highlightParts(this.$text(), this.$query(), this.$base()));
}
