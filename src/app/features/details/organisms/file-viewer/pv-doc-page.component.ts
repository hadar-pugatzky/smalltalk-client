import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { DocPage } from '@features/details/types/doc-pages.types';
import { docPage } from './doc-pages.util';
import { pvDir } from '@core/domain/file-content.util';

/* ---------- document page (PDF / Word) ---------- */
@Component({
  selector: 'app-pv-doc-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './pv-doc-page.component.scss',
  templateUrl: './pv-doc-page.component.html',
})
export class PvDocPageComponent {
  public readonly $att = input.required<any>({ alias: 'att' });
  public readonly $idx = input(0, { alias: 'idx' });
  public readonly $total = input(1, { alias: 'total' });
  public readonly $lang = input('en', { alias: 'lang' });
  public readonly $word = input(false, { alias: 'word' });
  public readonly $page = computed<DocPage>(() => docPage(this.$att(), this.$idx(), this.$total(), this.$lang()));
  public readonly $dir = computed(() => pvDir(this.$lang()));
  public round = Math.round;
}
