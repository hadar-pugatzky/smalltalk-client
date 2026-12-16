import { range } from '@core/domain/array.util';
import { Component, ChangeDetectionStrategy, input, computed, signal } from '@angular/core';
import { pvLang, pvT, pvDir, pvRand, pvHash, pvPick } from '@core/domain/file-content.util';
import { fileKindColor } from '@core/domain/file-kinds.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- spreadsheet (XLSX / CSV) ---------- */
@Component({
  selector: 'app-pv-sheet-stage',
  imports: [StopClickDirective],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-sheet-stage.component.scss',
  templateUrl: './pv-sheet-stage.component.html',
})
export class PvSheetStageComponent {
  public readonly $att = input.required<any>({ alias: 'att' });
  public readonly letters = 'ABCDEFGHIJ';
  public readonly $lang = computed(() => pvLang(this.$att().name));
  public readonly $csv = computed(() => this.$att().kind === 'csv');
  public readonly $tabs = computed(() => (this.$csv() ? [this.$att().name] : pvT(this.$lang()).sheets));
  public readonly $color = computed(() => fileKindColor(this.$att().kind));
  public readonly $dir = computed(() => pvDir(this.$lang()));
  public readonly $tab = signal(0);
  public readonly $sel = signal<[number, number]>([1, 1]);
  public readonly $data = computed(() => {
    const att = this.$att(),
      T = pvT(this.$lang()),
      isCsv = this.$csv(),
      r = pvRand(pvHash(att.name + this.$tab()));
    const cols =
      isCsv && /bench/i.test(att.name)
        ? ['engine', 'dataset', 'p50_ms', 'p99_ms', 'qps', 'recall@10']
        : isCsv
          ? ['id', 'age', 'sex', 'lactate', 'wbc', 'outcome']
          : T.cols;
    const rows: any[][] = [cols];
    range(28).forEach((i) => {
      if (isCsv && /bench/i.test(att.name)) {
        rows.push([
          pvPick(r, ['qdrant', 'milvus', 'pgvector']),
          pvPick(r, ['sift-1m', 'glove-100', 'deep-10m']),
          (2 + r() * 8).toFixed(1),
          (10 + r() * 60).toFixed(1),
          Math.round(800 + r() * 4000),
          (0.9 + r() * 0.09).toFixed(3),
        ]);
      } else if (isCsv) {
        rows.push([
          `P${String(1001 + i)}`,
          18 + Math.floor(r() * 70),
          pvPick(r, ['M', 'F']),
          (0.8 + r() * 5).toFixed(1),
          (4 + r() * 16).toFixed(1),
          pvPick(r, ['discharged', 'ICU', 'ward']),
        ]);
      } else {
        const d = 1 + Math.floor(r() * 28);
        rows.push([
          `${String(d).padStart(2, '0')}.09.2024`,
          pvPick(r, T.items),
          pvPick(r, T.people),
          1 + Math.floor(r() * 20),
          (100 + Math.floor(r() * 9000)).toLocaleString(),
          pvPick(r, T.status),
        ]);
      }
    });
    return rows;
  });
  public readonly $val = computed(() => {
    const d = this.$data(),
      s = this.$sel();
    return String((d[s[0]] ? d[s[0]][s[1]] : '') ?? '');
  });
  public isNum = (v: any) => typeof v === 'number' || /^[\d.,]+$/.test(v);
}
