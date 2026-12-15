import { QNode, QGroup } from '@core/types/query.types';
import { NlPart } from '@features/search/types/query-builder.types';
import { nlCond } from './bracket-builder.util';
import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { D } from '@core/data/corpus.db';

export function nlTree(node: QNode, depth = 0, out: NlPart[] = []): NlPart[] {
  if (node.type === 'cond') {
    nlCond(node).forEach((s) => out.push(s));
    return out;
  }
  const kids = node.children;
  if (!kids.length) {
    out.push({ t: 'ללא תנאים', cls: 'nl-dim' });
    return out;
  }
  const wrap = depth > 0 && kids.length > 1;
  if (wrap) out.push({ t: '(', cls: 'nl-paren' });
  kids.forEach((k, i) => {
    if (i) out.push({ t: node.op === 'AND' ? 'וגם' : 'או', cls: 'nl-join ' + node.op });
    nlTree(k, depth + 1, out);
  });
  if (wrap) out.push({ t: ')', cls: 'nl-paren' });
  return out;
}

/** Molecule · the query read back as a sentence */
@Component({
  selector: 'st-nl-sentence',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './nl-sentence.component.scss',
  templateUrl: './nl-sentence.component.html',
})
export class NlSentenceComponent {
  public readonly tree = input.required<QGroup>();
  public readonly appId = input('all');
  public readonly app = computed<any>(() => (D as any).appById?.[this.appId()]);
  public readonly parts = computed(() => nlTree(this.tree()));
}
