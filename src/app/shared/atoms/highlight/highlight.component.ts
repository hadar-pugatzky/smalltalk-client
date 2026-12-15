import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { HlPart } from '@shared/types/highlight.types';

/** split `text` on case-insensitive occurrences of `query`; matches carry a running index from `base` */
export function hlParts(text: string, query: string, base = 0): HlPart[] {
  if (!query || !text) return [{ t: text || '' }];
  const q = query.trim();
  if (!q) return [{ t: text }];
  const out: HlPart[] = [],
    lower = text.toLowerCase(),
    lq = q.toLowerCase();
  let i = 0,
    m = base;
  while (i < text.length) {
    const f = lower.indexOf(lq, i);
    if (f === -1) {
      out.push({ t: text.slice(i) });
      break;
    }
    if (f > i) out.push({ t: text.slice(i, f) });
    out.push({ t: text.slice(f, f + q.length), m: true, idx: m++ });
    i = f + q.length;
  }
  return out;
}
export function countMatches(text: string, query: string): number {
  if (!query || !text) return 0;
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  let c = 0,
    i = 0;
  const lower = text.toLowerCase();
  while ((i = lower.indexOf(q, i)) !== -1) {
    c++;
    i += q.length;
  }
  return c;
}

/** Atom · highlights the in-chat search term (bright yellow), marking the current hit. */
@Component({
  selector: 'st-hl',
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
