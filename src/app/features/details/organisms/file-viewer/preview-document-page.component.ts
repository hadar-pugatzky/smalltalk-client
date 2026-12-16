import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { DocumentPage } from '@features/details/types/document-pages.types';
import { documentPage } from './document-pages.util';
import { previewDirection } from '@core/domain/file-content.util';

/* ---------- document page (PDF / Word) ---------- */
@Component({
  selector: 'app-preview-document-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './preview-document-page.component.scss',
  templateUrl: './preview-document-page.component.html',
})
export class PreviewDocumentPageComponent {
  public readonly $attachment = input.required<any>({ alias: 'attachment' });
  public readonly $index = input(0, { alias: 'index' });
  public readonly $total = input(1, { alias: 'total' });
  public readonly $lang = input('en', { alias: 'lang' });
  public readonly $word = input(false, { alias: 'word' });
  public readonly $page = computed<DocumentPage>(() =>
    documentPage(this.$attachment(), this.$index(), this.$total(), this.$lang()),
  );
  public readonly $direction = computed(() => previewDirection(this.$lang()));
  public round = Math.round;
}
