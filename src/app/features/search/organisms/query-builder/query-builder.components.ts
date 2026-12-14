import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { D } from '@core/data/corpus.db';
import { isCapTok } from '@core/domain/capsules.util';
import { newCond, newGroup } from '@core/domain/query.engine';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ValuePickerComponent, WordChipsComponent } from '@features/search/molecules/query-inputs/query-inputs.components';
import { FIELDS, KINDS, LANGS, OPS, OP_TONE } from '@core/domain/query.consts';
import { QCond, QGroup } from '@core/domain/query.types';
import { PickOpt } from '@features/search/molecules/query-inputs/query-inputs.types';
import { TreeOp } from './query-builder.types';

/** Molecule · one condition row of the query builder */
@Component({
  selector: 'st-cond-row',
  standalone: true,
  imports: [IconComponent, FormsModule, WordChipsComponent, ValuePickerComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let n = node();
    <div [class]="'cond-row tone-' + tone()">
      <span class="cond-grip"></span>
      <select
        class="cond-field"
        [ngModel]="n.field"
        (ngModelChange)="setField($event)"
      >
        @for (f of fieldList; track f[0]) {
          <option [value]="f[0]">{{ f[1].label }}</option>
        }
      </select>
      <select
        [class]="'cond-op tone-' + tone()"
        [ngModel]="n.op"
        (ngModelChange)="patch.emit({ op: $event })"
      >
        @for (o of ops(); track o) {
          <option [value]="o">{{ OPS[o] }}</option>
        }
      </select>
      <div class="cond-val">
        @switch (n.field) {
          @case ('content') {
            <st-word-chips
              [value]="n.words"
              [tone]="tone()"
              (change)="setWords($event)"
              [placeholder]="n.op === 'phrase' ? 'ביטוי מדויק + Enter' : 'מילה + Enter · # לכמוסה'"
            />
          }
          @case ('sender') {
            <st-value-picker
              [options]="senderOpts()"
              [value]="n.values"
              (change)="patch.emit({ values: $event })"
              placeholder="בחר אנשי קשר…"
            />
          }
          @case ('chat') {
            <st-value-picker
              [options]="chatOpts()"
              [value]="n.values"
              (change)="patch.emit({ values: $event })"
              placeholder="בחר צ׳אטים…"
            />
          }
          @case ('language') {
            <st-value-picker
              [options]="langOpts"
              [value]="n.values"
              (change)="patch.emit({ values: $event })"
              placeholder="בחר שפות…"
            />
          }
          @case ('attachment') {
            @if (n.op === 'kindIs') {
              <select
                class="cond-plain"
                [ngModel]="n.kind"
                (ngModelChange)="patch.emit({ kind: $event })"
              >
                @for (k of kindList; track k[0]) {
                  <option [value]="k[0]">{{ k[1] }}</option>
                }
              </select>
            } @else {
              <span class="cond-note">ללא ערך נוסף</span>
            }
          }
          @case ('date') {
            <div class="cond-dates">
              @if (n.op === 'after' || n.op === 'between') {
                <input
                  type="date"
                  [ngModel]="n.from"
                  (ngModelChange)="patch.emit({ from: $event })"
                />
              }
              @if (n.op === 'before' || n.op === 'between') {
                <input
                  type="date"
                  [ngModel]="n.to"
                  (ngModelChange)="patch.emit({ to: $event })"
                />
              }
            </div>
          }
        }
      </div>
      <button
        class="cond-x"
        (click)="remove.emit()"
        [disabled]="!canRemove()"
        title="הסר תנאי"
      >
        <svg
          st-icon
          name="close"
          [size]="15"
        ></svg>
      </button>
    </div>`,
})
export class CondRowComponent {
  readonly node = input.required<QCond>();
  readonly canRemove = input(true);
  readonly scopeChats = input<any[]>([]);
  readonly patch = output<any>();
  readonly remove = output<void>();
  readonly OPS = OPS;
  readonly fieldList = Object.entries(FIELDS);
  readonly kindList = Object.entries(KINDS);
  readonly langOpts: PickOpt[] = Object.entries(LANGS).map(([id, label]) => ({ id, label }));
  readonly tone = computed(() => OP_TONE[this.node().op] || 'must');
  readonly ops = computed(() => {
    const n = this.node();
    return (FIELDS[n.field]?.ops || []).filter(
      (o) => !(o === 'all' && n.field === 'content' && (n.words || []).some(isCapTok)),
    );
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
    this.patch.emit(w.some(isCapTok) && this.node().op === 'all' ? { words: w, op: 'any' } : { words: w });
  }
}

/** Organism · recursive AND/OR group */
@Component({
  selector: 'st-group-node',
  standalone: true,
  imports: [IconComponent, CondRowComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let n = node();
    <div
      [class]="'qgroup' + (depth() === 0 ? ' root' : '') + ' op-' + n.op"
      [attr.data-depth]="depth()"
    >
      <div class="qgroup-head">
        <div class="opsw">
          @for (o of ['AND', 'OR']; track o) {
            <button
              [class.on]="n.op === o"
              (click)="op.emit({ k: 'upd', id: n.id, patch: { op: o } })"
            >
              {{ o === 'AND' ? 'וגם' : 'או' }}<small>{{ o }}</small>
            </button>
          }
        </div>
        <span class="qgroup-meta">{{ n.children.length }} תנאים</span>
        <div style="flex:1"></div>
        <button
          class="qbtn"
          (click)="op.emit({ k: 'add', groupId: n.id, child: mkCond() })"
        >
          + תנאי
        </button>
        <button
          class="qbtn"
          (click)="op.emit({ k: 'add', groupId: n.id, child: mkGroup(n.op === 'AND' ? 'OR' : 'AND') })"
        >
          + קבוצה
        </button>
        @if (depth() > 0) {
          <button
            class="qbtn danger"
            (click)="op.emit({ k: 'rm', id: n.id })"
          >
            <svg
              st-icon
              name="close"
              [size]="14"
            ></svg>
          </button>
        }
      </div>
      <div class="qgroup-body">
        @for (c of n.children; track c.id; let i = $index) {
          <div class="qslot">
            @if (i > 0) {
              <span [class]="'joiner ' + n.op">{{ n.op === 'AND' ? 'וגם' : 'או' }}</span>
            }
            @if (c.type === 'group') {
              <st-group-node
                [node]="$any(c)"
                [depth]="depth() + 1"
                [scopeChats]="scopeChats()"
                (op)="op.emit($event)"
              />
            } @else {
              <st-cond-row
                [node]="$any(c)"
                [scopeChats]="scopeChats()"
                [canRemove]="n.children.length > 1 || depth() > 0"
                (patch)="op.emit({ k: 'upd', id: c.id, patch: $event })"
                (remove)="op.emit({ k: 'rm', id: c.id })"
              />
            }
          </div>
        }
        @if (!n.children.length) {
          <div class="qempty">קבוצה ריקה — הוסף תנאי</div>
        }
      </div>
    </div>`,
})
export class GroupNodeComponent {
  readonly node = input.required<QGroup>();
  readonly depth = input(0);
  readonly scopeChats = input<any[]>([]);
  readonly op = output<TreeOp>();
  mkCond = () => newCond();
  mkGroup = (o: 'AND' | 'OR') => newGroup(o);
}
