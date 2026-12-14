import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { WordChipsComponent } from '@features/search/molecules/query-inputs/word-chips.component';
import { ValuePickerComponent } from '@features/search/molecules/query-inputs/value-picker.component';
import { QCond } from '@core/types/query.types';
import { OPS, FIELDS, KINDS, LANGS, OP_TONE } from '@core/consts/query.consts';
import { PickOpt } from '@features/search/types/query-builder.types';
import { isCapTok } from '@core/domain/capsules.util';
import { D } from '@core/data/corpus.db';

/** Molecule · condition row v2 (value first, actions on hover) */
@Component({
  selector: 'st-cond-row2',
  standalone: true,
  imports: [IconComponent, FormsModule, WordChipsComponent, ValuePickerComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './cond-row2.component.scss',
  templateUrl: './cond-row2.component.html',
})
export class CondRow2Component {
  readonly node = input.required<QCond>();
  readonly canRemove = input(true);
  readonly scopeChats = input<any[]>([]);
  readonly patch = output<any>();
  readonly remove = output<void>();
  readonly OPS = OPS;
  readonly fieldList = Object.entries(FIELDS);
  readonly kindList = Object.entries(KINDS);
  readonly langOpts: PickOpt[] = Object.entries(LANGS).map(([id, label]) => ({ id, label }));
  readonly f = computed(() => FIELDS[this.node().field] || FIELDS['content']);
  readonly tone = computed(() => OP_TONE[this.node().op] || 'must');
  readonly ops = computed(() => {
    const n = this.node();
    return this.f().ops.filter((o) => !(o !== 'any' && n.field === 'content' && (n.words || []).some(isCapTok)));
  });
  readonly senderOpts = computed<PickOpt[]>(() => {
    const ids = new Set<string>();
    this.scopeChats().forEach((c) => c.participants.forEach((p: string) => ids.add(p)));
    return [...ids]
      .filter((id) => D.P[id])
      .map((id) => ({ id, label: D.P[id].name, color: D.P[id].color, sub: D.P[id].phone }));
  });
  readonly chatOpts = computed<PickOpt[]>(() =>
    this.scopeChats().map((c) => ({
      id: c.id,
      label: c.title,
      color: c.color,
      sub: c.type === 'group' ? 'קבוצה' : 'שיחה',
    })),
  );
  setField(fd: string): void {
    this.patch.emit({ field: fd, op: FIELDS[fd].ops[0], words: [], values: [] });
  }
  setWords(w: string[]): void {
    this.patch.emit(w.some(isCapTok) && this.node().op !== 'any' ? { words: w, op: 'any' } : { words: w });
  }
}
