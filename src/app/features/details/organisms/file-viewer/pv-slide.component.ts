import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { slideModel } from './doc-pages.util';
import { pvDir } from '@core/domain/file-content.util';

/* ---------- slides (PPTX) ---------- */
@Component({
  selector: 'app-pv-slide',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './pv-slide.component.scss',
  templateUrl: './pv-slide.component.html',
})
export class PvSlideComponent {
  public readonly $att = input.required<any>({ alias: 'att' });
  public readonly $idx = input(0, { alias: 'idx' });
  public readonly $lang = input('en', { alias: 'lang' });
  public readonly $slide = computed(() => slideModel(this.$att(), this.$idx(), this.$lang()));
  public readonly $dir = computed(() => pvDir(this.$lang()));
}
