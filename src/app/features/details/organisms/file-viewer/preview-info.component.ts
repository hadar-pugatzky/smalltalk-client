import { Component, ChangeDetectionStrategy, input, output, computed, inject } from '@angular/core';
import { PeopleStore } from '@core/state/people.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import {
  previewHash,
  previewRandom,
  previewExtension,
  previewPick,
  previewAudioLang,
  previewPages,
} from '@core/domain/file-content.util';
import { fileKindLabel } from '@core/domain/file-kinds.util';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { PREVIEW_LANG_HE, isVoiceTranscriptEnabled } from '@core/consts/file-content.consts';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- metadata panel ---------- */
@Component({
  selector: 'app-preview-info',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './preview-info.component.scss',
  templateUrl: './preview-info.component.html',
})
export class PreviewInfoComponent {
  private readonly _peopleStore = inject(PeopleStore);
  public readonly $item = input.required<any>({ alias: 'item' });
  public readonly $chat = input<any>(null, { alias: 'chat' });
  public readonly $day = input('', { alias: 'day' });
  public readonly $translation = input('off', { alias: 'translation' });
  public readonly toggleTranslation = output<void>();
  public readonly $model = computed(() => {
    const item = this.$item(),
      chat = this.$chat(),
      day = this.$day();
    const hash = previewHash(item.name + item.size);
    const hex = Array.from({ length: 8 }, (_, index) =>
      (previewHash(item.name + index) >>> 0).toString(16).padStart(8, '0'),
    ).join('');
    const random = previewRandom(hash);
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
      ['סוג', fileKindLabel(item.kind) + ' · .' + previewExtension(item.name)],
      ['גודל', item.size],
      ['MIME', mime],
      ['שולח', this._peopleStore.person(item.sender)?.name],
      ['צ׳אט', chat?.title],
      ['אפליקציה', chat?.app?.name],
      ['נשלח', `${day || ''} · ${TIME_ZONE(item.time)}`],
    ];
    if (item.kind === 'image' || item.kind === 'gif') {
      const cams = ['iPhone 13 · f/1.6', 'Galaxy S23 · f/1.8', 'Pixel 7 · f/1.9', 'Canon EOS R6 · 50mm'];
      rows.push(
        ['מידות', previewPick(random, ['4032 × 3024', '3024 × 4032', '1920 × 1080', '1600 × 1600'])],
        ['מצלמה', item.kind === 'gif' ? '—' : previewPick(random, cams)],
      );
      if (hash % 3 === 0) {
        rows.push(['GPS', `${(31.9 + random() * 1.2).toFixed(5)}, ${(34.7 + random() * 0.6).toFixed(5)}`]);
      }
    }
    if (item.kind === 'video') {
      rows.push(
        ['רזולוציה', previewPick(random, ['1920 × 1080 · 30fps', '1080 × 1920 · 30fps', '3840 × 2160 · 60fps'])],
        ['קודק', 'H.264 / AAC'],
        ['משך', item.dur],
      );
    }
    if (item.kind === 'audio' || item.kind === 'music') {
      rows.push(['משך', item.dur]);
    }
    /* the transcript's language and its translate button; hidden with the transcript */
    const audioLang = isVoiceTranscriptEnabled && item.kind === 'audio' ? previewAudioLang(item, chat) : null;
    if (audioLang) {
      rows.push(['שפת תמלול', PREVIEW_LANG_HE[audioLang]]);
    }
    if (item.kind === 'pdf' || item.kind === 'doc') {
      rows.push(
        ['עמודים', previewPages(item)],
        [
          'יוצר',
          item.kind === 'pdf'
            ? previewPick(random, ['Adobe Acrobat 23.1', 'Microsoft Word 2021', 'Scanner · ScanSnap'])
            : 'Microsoft Word 2021',
        ],
      );
    }
    if (item.kind === 'ppt') {
      rows.push(['שקפים', item.pages || 10]);
    }
    if (item.kind === 'zip') {
      rows.push(['קבצים', item.files || 10], ['הצפנה', hash % 4 === 0 ? 'מוגן בסיסמה' : 'ללא']);
    }
    return { rows, hex, aLang: audioLang };
  });
}
