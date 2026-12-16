import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { pvHash, pvRand, pvExt, pvPick, pvAudioLang, pvPages } from '@core/domain/file-content.util';
import { fileKindLabel } from '@core/domain/file-kinds.util';
import { D, TZ } from '@core/data/corpus.db';
import { PV_LANG_HE } from '@core/consts/file-content.consts';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- metadata panel ---------- */
@Component({
  selector: 'app-pv-info',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './pv-info.component.scss',
  templateUrl: './pv-info.component.html',
})
export class PvInfoComponent {
  public readonly $item = input.required<any>({ alias: 'item' });
  public readonly $chat = input<any>(null, { alias: 'chat' });
  public readonly $day = input('', { alias: 'day' });
  public readonly $tr = input('off', { alias: 'tr' });
  public readonly toggleTr = output<void>();
  public readonly $model = computed(() => {
    const item = this.$item(),
      chat = this.$chat(),
      day = this.$day();
    const h = pvHash(item.name + item.size);
    const hex = Array.from({ length: 8 }, (_, i) => (pvHash(item.name + i) >>> 0).toString(16).padStart(8, '0')).join(
      '',
    );
    const r = pvRand(h);
    const mime = (
      {
        image: 'image/jpeg',
        gif: 'image/gif',
        video: 'video/mp4',
        pdf: 'application/pdf',
        doc: 'application/vnd…wordprocessingml',
        xls: 'application/vnd…spreadsheetml',
        csv: 'text/csv',
        ppt: 'application/vnd…presentationml',
        txt: 'text/plain',
        zip: 'application/zip',
        audio: item.voice ? 'audio/ogg; codecs=opus' : 'audio/mp4',
        music: 'audio/mpeg',
      } as any
    )[item.kind];
    const rows: any[][] = [
      [
        'מצב',
        item.state === 'requestable'
          ? 'לא הורד · ניתן לבקש'
          : item.state === 'unavailable'
            ? 'לא זמין · לא ניתן לבקש'
            : 'קיים',
      ],
      ['סוג', fileKindLabel(item.kind) + ' · .' + pvExt(item.name)],
      ['גודל', item.size],
      ['MIME', mime],
      ['שולח', D.P[item.sender]?.name],
      ['צ׳אט', chat?.title],
      ['אפליקציה', chat?.app?.name],
      ['נשלח', `${day || ''} · ${TZ(item.time)}`],
    ];
    if (item.kind === 'image' || item.kind === 'gif') {
      const cams = ['iPhone 13 · f/1.6', 'Galaxy S23 · f/1.8', 'Pixel 7 · f/1.9', 'Canon EOS R6 · 50mm'];
      rows.push(
        ['מידות', pvPick(r, ['4032 × 3024', '3024 × 4032', '1920 × 1080', '1600 × 1600'])],
        ['מצלמה', item.kind === 'gif' ? '—' : pvPick(r, cams)],
      );
      if (h % 3 === 0) {
        rows.push(['GPS', `${(31.9 + r() * 1.2).toFixed(5)}, ${(34.7 + r() * 0.6).toFixed(5)}`]);
      }
    }
    if (item.kind === 'video') {
      rows.push(
        ['רזולוציה', pvPick(r, ['1920 × 1080 · 30fps', '1080 × 1920 · 30fps', '3840 × 2160 · 60fps'])],
        ['קודק', 'H.264 / AAC'],
        ['משך', item.dur],
      );
    }
    if (item.kind === 'audio' || item.kind === 'music') {
      rows.push(['משך', item.dur]);
    }
    const aLang = item.kind === 'audio' ? pvAudioLang(item, chat) : null;
    if (aLang) {
      rows.push(['שפת תמלול', PV_LANG_HE[aLang]]);
    }
    if (item.kind === 'pdf' || item.kind === 'doc') {
      rows.push(
        ['עמודים', pvPages(item)],
        [
          'יוצר',
          item.kind === 'pdf'
            ? pvPick(r, ['Adobe Acrobat 23.1', 'Microsoft Word 2021', 'Scanner · ScanSnap'])
            : 'Microsoft Word 2021',
        ],
      );
    }
    if (item.kind === 'ppt') {
      rows.push(['שקפים', item.pages || 10]);
    }
    if (item.kind === 'zip') {
      rows.push(['קבצים', item.files || 10], ['הצפנה', h % 4 === 0 ? 'מוגן בסיסמה' : 'ללא']);
    }
    return { rows, hex, aLang };
  });
}
