import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { indexesOf } from '@core/domain/text-scan.util';
import { HlPart } from '@shared/types/highlight.types';

/** split `text` on case-insensitive occurrences of `query`; matches carry a running index from `base` */
export function hlParts(text: string, query: string, base = 0): HlPart[] {
  if (!query || !text) {
    return [{ t: text || '' }];
  }
  const q = query.trim();
  if (!q) {
    return [{ t: text }];
  }
  const out: HlPart[] = [],
    lower = text.toLowerCase(),
    lq = q.toLowerCase();
  const end = indexesOf(lower, lq).reduce((i, f, k) => {
    if (f > i) {
      out.push({ t: text.slice(i, f) });
    }
    out.push({ t: text.slice(f, f + q.length), m: true, idx: base + k });
    return f + q.length;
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
  const q = query.trim().toLowerCase();
  if (!q) {
    return 0;
  }
  return indexesOf(text.toLowerCase(), q).length;
}

/** Atom · highlights the in-chat search term (bright yellow), marking the current hit. */
@Component({
  selector: 'app-hl',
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
  public readonly $parts = computed(() => hlParts(this.$text(), this.$query(), this.$base()));
}
