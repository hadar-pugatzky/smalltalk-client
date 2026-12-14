import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { DocPage } from '@features/details/types/doc-pages.types';
import { docPage } from './doc-pages.util';
import { pvDir } from '@core/domain/file-content.util';

/* ---------- document page (PDF / Word) ---------- */
@Component({
  selector: 'st-pv-doc-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './pv-doc-page.component.scss',
  templateUrl: './pv-doc-page.component.html',
})
export class PvDocPageComponent {
  readonly att = input.required<any>();
  readonly idx = input(0);
  readonly total = input(1);
  readonly lang = input('en');
  readonly word = input(false);
  readonly page = computed<DocPage>(() => docPage(this.att(), this.idx(), this.total(), this.lang()));
  readonly dir = computed(() => pvDir(this.lang()));
  round = Math.round;
}
