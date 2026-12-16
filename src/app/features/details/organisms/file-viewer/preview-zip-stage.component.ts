import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AppStore } from '@core/state/app.store';
import { fileKindColor, fileKindIcon } from '@core/domain/file-kinds.util';
import { previewRandom, previewHash, previewTitle, previewPick } from '@core/domain/file-content.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- zip archive ---------- */
@Component({
  selector: 'app-preview-zip-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './preview-zip-stage.component.scss',
  templateUrl: './preview-zip-stage.component.html',
})
export class PreviewZipStageComponent {
  private _store = inject(AppStore);
  public readonly $attachment = input.required<any>({ alias: 'attachment' });
  public readonly zipColor = fileKindColor('zip');
  public readonly $fileCount = computed(() => this.$attachment().files || 10);
  public readonly $rows = computed(() => {
    const attachment = this.$attachment(),
      random = previewRandom(previewHash(attachment.name)),
      base = previewTitle(attachment.name).replace(/\s+/g, '_');
    const isPhoto = /select|raw|port|photo|screen|скрин|отзыв/i.test(attachment.name),
      isCode = /script|monitor|hotfix|analysis/i.test(attachment.name);
    const extensions = isPhoto
      ? /raw/i.test(attachment.name)
        ? ['CR3', 'CR3', 'XMP']
        : ['jpg', 'png']
      : isCode
        ? ['py', 'yml', 'sh', 'json', 'md']
        : ['pdf', 'pdf', 'docx', 'xlsx', 'jpg'];
    return Array.from({ length: Math.min(this.$fileCount(), 120) }, (_, index) => {
      const extension = previewPick(random, extensions);
      const fileName = isCode
        ? previewPick(random, ['main', 'config', 'deploy', 'alerts', 'utils', 'README', 'requirements', 'cleanup']) +
          '_' +
          (index + 1) +
          '.' +
          extension
        : `${base}_${String(index + 1).padStart(3, '0')}.${extension}`;
      const kilobytes = isPhoto ? 2000 + random() * 30000 : isCode ? 1 + random() * 40 : 40 + random() * 900;
      return { name: fileName, extension, kilobytes, folder: index % 7 === 0 && !isCode ? 'extra/' : '' };
    });
  });
  public readonly $total = computed(() => this.$rows().reduce((total, row) => total + row.kilobytes, 0));
  public formatKilobytes = (kilobytes: number) =>
    kilobytes > 1000 ? (kilobytes / 1000).toFixed(1) + ' MB' : Math.max(1, Math.round(kilobytes)) + ' KB';
  private _kindOf = (extension: string) =>
    (
      ({
        jpg: 'image',
        png: 'image',
        CR3: 'image',
        pdf: 'pdf',
        docx: 'doc',
        xlsx: 'xls',
        py: 'txt',
        yml: 'txt',
        sh: 'txt',
        json: 'txt',
        md: 'txt',
        XMP: 'txt',
      }) as any
    )[extension] || 'file';
  public kindColor = (extension: string) => fileKindColor(this._kindOf(extension));
  public kindIcon = (extension: string) => fileKindIcon(this._kindOf(extension));
  public padTwo = (value: number) => String(value).padStart(2, '0');
  public toast(text: string): void {
    this._store.dispatch({ type: 'TOAST', text });
  }
}
