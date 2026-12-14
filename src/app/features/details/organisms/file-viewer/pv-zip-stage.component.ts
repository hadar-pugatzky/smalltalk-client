import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AppStore } from '@core/state/app.store';
import { fileKindColor, fileKindIcon } from '@core/domain/file-kinds.util';
import { pvRand, pvHash, pvTitle, pvPick } from '@core/domain/file-content.util';

/* ---------- zip archive ---------- */
@Component({
  selector: 'st-pv-zip-stage',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './pv-zip-stage.component.scss',
  templateUrl: './pv-zip-stage.component.html',
})
export class PvZipStageComponent {
  private store = inject(AppStore);
  readonly att = input.required<any>();
  readonly zipColor = fileKindColor('zip');
  readonly n = computed(() => this.att().files || 10);
  readonly rows = computed(() => {
    const att = this.att(),
      r = pvRand(pvHash(att.name)),
      base = pvTitle(att.name).replace(/\s+/g, '_');
    const photo = /select|raw|port|photo|screen|скрин|отзыв/i.test(att.name),
      code = /script|monitor|hotfix|analysis/i.test(att.name);
    const exts = photo
      ? /raw/i.test(att.name)
        ? ['CR3', 'CR3', 'XMP']
        : ['jpg', 'png']
      : code
        ? ['py', 'yml', 'sh', 'json', 'md']
        : ['pdf', 'pdf', 'docx', 'xlsx', 'jpg'];
    return Array.from({ length: Math.min(this.n(), 120) }, (_, i) => {
      const e = pvPick(r, exts);
      const nm = code
        ? pvPick(r, ['main', 'config', 'deploy', 'alerts', 'utils', 'README', 'requirements', 'cleanup']) +
          '_' +
          (i + 1) +
          '.' +
          e
        : `${base}_${String(i + 1).padStart(3, '0')}.${e}`;
      const kb = photo ? 2000 + r() * 30000 : code ? 1 + r() * 40 : 40 + r() * 900;
      return { nm, e, kb, folder: i % 7 === 0 && !code ? 'extra/' : '' };
    });
  });
  readonly tot = computed(() => this.rows().reduce((a, x) => a + x.kb, 0));
  fmtKb = (kb: number) => (kb > 1000 ? (kb / 1000).toFixed(1) + ' MB' : Math.max(1, Math.round(kb)) + ' KB');
  private kindOf = (e: string) =>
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
    )[e] || 'file';
  kColor = (e: string) => fileKindColor(this.kindOf(e));
  kIcon = (e: string) => fileKindIcon(this.kindOf(e));
  pad2 = (n: number) => String(n).padStart(2, '0');
  toast(text: string): void {
    this.store.dispatch({ type: 'TOAST', text });
  }
}
