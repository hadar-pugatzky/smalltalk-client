import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { slideModel } from './document-pages.util';
import { previewDirection } from '@core/domain/file-content.util';

/* ---------- slides (PPTX) ---------- */
@Component({
  selector: 'app-preview-slide',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './preview-slide.component.scss',
  templateUrl: './preview-slide.component.html',
})
export class PreviewSlideComponent {
  public readonly $attachment = input.required<any>({ alias: 'attachment' });
  public readonly $index = input(0, { alias: 'index' });
  public readonly $lang = input('en', { alias: 'lang' });
  public readonly $slide = computed(() => slideModel(this.$attachment(), this.$index(), this.$lang()));
  public readonly $direction = computed(() => previewDirection(this.$lang()));
}
