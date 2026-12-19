import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import {
  previewLang,
  previewDirection,
  previewTexts,
  previewRandom,
  previewHash,
  previewPick,
  previewFormat,
} from '@core/domain/file-content.util';
import { isVoiceTranscriptEnabled } from '@core/consts/file-content.consts';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- text / log ---------- */
@Component({
  selector: 'app-preview-text-stage',
  imports: [StopClickDirective],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './preview-text-stage.component.scss',
  templateUrl: './preview-text-stage.component.html',
})
export class PreviewTextStageComponent {
  public readonly $attachment = input.required<any>({ alias: 'attachment' });
  public readonly $lang = computed(() => previewLang(this.$attachment().name));
  public readonly $direction = computed(() => previewDirection(this.$lang()));
  public readonly $log = computed(() => /\.log$/i.test(this.$attachment().name));
  public readonly $lines = computed<string[]>(() => {
    const name = this.$attachment().name,
      texts = previewTexts(this.$lang()),
      random = previewRandom(previewHash(name));
    if (/\.log$/i.test(name)) {
      const event = [
        'Starting deployment pipeline #4471',
        'Running database migrations',
        'Acquiring migration lock',
        'Timeout waiting for lock after 30000ms',
        'Retrying (attempt 2/5)',
        'Health check failed: /api/status 503',
        'Disk usage at 97% on /var/log',
        'Connection pool exhausted (max=50)',
        'Rolling back to release 1.4.1',
        'Deployment finished with errors',
      ];
      return Array.from({ length: 60 }, (_, index) => {
        const level = previewPick(random, ['INFO', 'INFO', 'INFO', 'WARN', 'ERROR']);
        return `2024-09-12T03:${String(10 + Math.floor(index / 3)).padStart(2, '0')}:${String(Math.floor(random() * 60)).padStart(2, '0')}.${String(Math.floor(random() * 999)).padStart(3, '0')}Z  ${level.padEnd(5)}  [${previewPick(random, ['deploy', 'db', 'api', 'worker'])}] ${previewPick(random, event)}`;
      });
    }
    if (/קניות|list|shopping/i.test(name)) {
      return texts.list.map((item: string) => '☐ ' + item);
    }
    if (isVoiceTranscriptEnabled && /תמלול|transcript/i.test(name)) {
      return texts.trans.map(
        (translation: any, index: number) =>
          `[${previewFormat(index * 11)}] ${index % 2 ? 'דובר ב׳' : 'דובר א׳'}: ${Array.isArray(translation) ? translation[0] : translation}`,
      );
    }
    return texts.paragraphs.concat(texts.paragraphs.slice(0, 3));
  });
}
