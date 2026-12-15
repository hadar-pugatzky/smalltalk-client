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
  public readonly att = input.required<any>();
  public readonly idx = input(0);
  public readonly total = input(1);
  public readonly lang = input('en');
  public readonly word = input(false);
  public readonly page = computed<DocPage>(() => docPage(this.att(), this.idx(), this.total(), this.lang()));
  public readonly dir = computed(() => pvDir(this.lang()));
  public round = Math.round;
}
