import { range } from '@core/domain/array.util';
import { Component, ChangeDetectionStrategy, input, computed, signal } from '@angular/core';
import {
  previewLang,
  previewTexts,
  previewDirection,
  previewRandom,
  previewHash,
  previewPick,
} from '@core/domain/file-content.util';
import { fileKindColor } from '@core/domain/file-kinds.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- spreadsheet (XLSX / CSV) ---------- */
@Component({
  selector: 'app-preview-sheet-stage',
  imports: [StopClickDirective],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './preview-sheet-stage.component.scss',
  templateUrl: './preview-sheet-stage.component.html',
})
export class PreviewSheetStageComponent {
  public readonly $attachment = input.required<any>({ alias: 'attachment' });
  public readonly letters = 'ABCDEFGHIJ';
  public readonly $lang = computed(() => previewLang(this.$attachment().name));
  public readonly $csv = computed(() => this.$attachment().kind === 'csv');
  public readonly $tabs = computed(() => (this.$csv() ? [this.$attachment().name] : previewTexts(this.$lang()).sheets));
  public readonly $color = computed(() => fileKindColor(this.$attachment().kind));
  public readonly $direction = computed(() => previewDirection(this.$lang()));
  public readonly $tab = signal(0);
  public readonly $selection = signal<[number, number]>([1, 1]);
  public readonly $data = computed(() => {
    const attachment = this.$attachment(),
      texts = previewTexts(this.$lang()),
      isCsv = this.$csv(),
      random = previewRandom(previewHash(attachment.name + this.$tab()));
    const columns =
      isCsv && /bench/i.test(attachment.name)
        ? ['engine', 'dataset', 'p50_ms', 'p99_ms', 'qps', 'recall@10']
        : isCsv
          ? ['id', 'age', 'sex', 'lactate', 'wbc', 'outcome']
          : texts.columns;
    const rows: any[][] = [columns];
    range(28).forEach((index) => {
      if (isCsv && /bench/i.test(attachment.name)) {
        rows.push([
          previewPick(random, ['qdrant', 'milvus', 'pgvector']),
          previewPick(random, ['sift-1m', 'glove-100', 'deep-10m']),
          (2 + random() * 8).toFixed(1),
          (10 + random() * 60).toFixed(1),
          Math.round(800 + random() * 4000),
          (0.9 + random() * 0.09).toFixed(3),
        ]);
      } else if (isCsv) {
        rows.push([
          `P${String(1001 + index)}`,
          18 + Math.floor(random() * 70),
          previewPick(random, ['M', 'F']),
          (0.8 + random() * 5).toFixed(1),
          (4 + random() * 16).toFixed(1),
          previewPick(random, ['discharged', 'ICU', 'ward']),
        ]);
      } else {
        const day = 1 + Math.floor(random() * 28);
        rows.push([
          `${String(day).padStart(2, '0')}.09.2024`,
          previewPick(random, texts.items),
          previewPick(random, texts.people),
          1 + Math.floor(random() * 20),
          (100 + Math.floor(random() * 9000)).toLocaleString(),
          previewPick(random, texts.status),
        ]);
      }
    });
    return rows;
  });
  public readonly $value = computed(() => {
    const data = this.$data(),
      selection = this.$selection();
    return String((data[selection[0]] ? data[selection[0]][selection[1]] : '') ?? '');
  });
  public isNumber = (value: any) => typeof value === 'number' || /^[\d.,]+$/.test(value);
}
