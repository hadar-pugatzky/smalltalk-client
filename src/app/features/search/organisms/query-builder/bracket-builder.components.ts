import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { D } from '@core/data/corpus.db';
import { Caps, capTokId, isCapTok } from '@core/domain/capsules.util';
import { condIsEmpty, newCond, newGroup } from '@core/domain/query.engine';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ValuePickerComponent, WordChipsComponent } from '@features/search/molecules/query-inputs/query-inputs.components';
import { FIELDS, KINDS, LANGS, OPS, OP_TONE } from '@core/domain/query.consts';
import { QCond, QGroup, QNode } from '@core/domain/query.types';
import { PickOpt } from '@features/search/molecules/query-inputs/query-inputs.types';
import { TreeOp } from './query-builder.types';
import { NlPart } from './bracket-builder.types';

/* ---------- query → Hebrew sentence ---------- */
const qq = (s: string) => '”' + s + '“';
function nlCond(c: QCond): NlPart[] {
  const out: NlPart[] = [];
  if (condIsEmpty(c) && c.field !== 'attachment') return [{ t: 'תנאי ריק', cls: 'nl-dim' }];
  const vals = (f: (v: string) => any) => c.values.map(f).filter(Boolean);
  const push = (t: string, cls?: string) => out.push({ t, cls: cls || 'nl-lead' });
  const list = (arr: string[], cls?: string) =>
    arr.forEach((w, i) => {
      if (i) out.push({ t: '/', cls: 'nl-dim' });
      out.push({ t: w, cls: cls || 'nl-term' });
    });
  switch (c.field) {
    case 'content': {
      const neg = c.op === 'none';
      push(
        ({ all: 'מכילה את', any: 'מכילה אחת מ־', none: 'לא מכילה', phrase: 'מכילה בדיוק' } as any)[c.op],
        neg ? 'nl-not' : 'nl-lead',
      );
      c.words.forEach((w, i) => {
        if (i) out.push({ t: c.op === 'all' ? '+' : '/', cls: 'nl-dim' });
        if (isCapTok(w)) {
          const k = Caps.get(capTokId(w));
          out.push({ t: '#' + (k ? k.name : '?'), cls: 'nl-term ex-cap' });
        } else out.push({ t: qq(w), cls: 'nl-term' });
      });
      break;
    }
    case 'sender':
      push(c.op === 'isNot' ? 'לא נשלחה מאת' : 'נשלחה מאת', c.op === 'isNot' ? 'nl-not' : 'nl-lead');
      list(vals((v) => D.P[v]?.name));
      break;
    case 'chat':
      push(c.op === 'isNot' ? 'לא בצ׳אט' : 'בצ׳אט', c.op === 'isNot' ? 'nl-not' : 'nl-lead');
      list(vals((v) => D.chats.find((x) => x.id === v)?.title));
      break;
    case 'language':
      push(c.op === 'isNot' ? 'לא בשפה' : 'בשפה', c.op === 'isNot' ? 'nl-not' : 'nl-lead');
      list(vals((v) => LANGS[v]));
      break;
    case 'attachment':
      if (c.op === 'hasAny') push('עם קובץ מצורף');
      else if (c.op === 'hasNone') push('בלי קובץ מצורף', 'nl-not');
      else {
        push('עם');
        list([KINDS[c.kind]]);
      }
      break;
    case 'date':
      if (c.op === 'between') {
        push('בין');
        list([c.from, c.to]);
      } else {
        push(c.op === 'after' ? 'אחרי' : 'לפני');
        list([c.from || c.to]);
      }
      break;
  }
  return out;
}
export function nlTree(node: QNode, depth = 0, out: NlPart[] = []): NlPart[] {
  if (node.type === 'cond') {
    nlCond(node).forEach((s) => out.push(s));
    return out;
  }
  const kids = node.children;
  if (!kids.length) {
    out.push({ t: 'ללא תנאים', cls: 'nl-dim' });
    return out;
  }
  const wrap = depth > 0 && kids.length > 1;
  if (wrap) out.push({ t: '(', cls: 'nl-paren' });
  kids.forEach((k, i) => {
    if (i) out.push({ t: node.op === 'AND' ? 'וגם' : 'או', cls: 'nl-join ' + node.op });
    nlTree(k, depth + 1, out);
  });
  if (wrap) out.push({ t: ')', cls: 'nl-paren' });
  return out;
}

/** Molecule · the query read back as a sentence */
@Component({
  selector: 'st-nl-sentence',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `<div class="nlq">
    <span class="nlq-pre">מחפש הודעות</span>
    @if (app(); as a) {
      @if (a.id !== 'all') {
        <span class="nl-scope">ב־{{ a.name }}</span>
      }
    }
    <span class="nlq-that">ש־</span>
    @for (p of parts(); track $index) {
      <span [class]="p.cls">{{ p.t }}</span>
    }
  </div>`,
})
export class NlSentenceComponent {
  readonly tree = input.required<QGroup>();
  readonly appId = input('all');
  readonly app = computed<any>(() => (D as any).appById?.[this.appId()]);
  readonly parts = computed(() => nlTree(this.tree()));
}

/** Molecule · condition row v2 (value first, actions on hover) */
@Component({
  selector: 'st-cond-row2',
  standalone: true,
  imports: [IconComponent, FormsModule, WordChipsComponent, ValuePickerComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let n = node();
    <div [class]="'crow tone-' + tone()">
      <svg
        st-icon
        [name]="f().icon"
        [size]="14"
        class="crow-ic"
      ></svg>
      <select
        class="crow-field"
        [ngModel]="n.field"
        (ngModelChange)="setField($event)"
      >
        @for (x of fieldList; track x[0]) {
          <option [value]="x[0]">{{ x[1].label }}</option>
        }
      </select>
      <select
        [class]="'crow-op tone-' + tone()"
        [ngModel]="n.op"
        (ngModelChange)="patch.emit({ op: $event })"
      >
        @for (o of ops(); track o) {
          <option [value]="o">{{ OPS[o] }}</option>
        }
      </select>
      <div class="crow-val">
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
                class="crow-plain"
                [ngModel]="n.kind"
                (ngModelChange)="patch.emit({ kind: $event })"
              >
                @for (k of kindList; track k[0]) {
                  <option [value]="k[0]">{{ k[1] }}</option>
                }
              </select>
            } @else {
              <span class="crow-note">אין ערך להזין — התנאי שלם</span>
            }
          }
          @case ('date') {
            <div class="crow-dates">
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
        class="crow-x"
        (click)="remove.emit()"
        [disabled]="!canRemove()"
        title="הסר תנאי"
      >
        <svg
          st-icon
          name="close"
          [size]="14"
        ></svg>
      </button>
    </div>`,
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

/** Organism · bracket group: the operator lives ON the bracket */
@Component({
  selector: 'st-bracket-group',
  standalone: true,
  imports: [IconComponent, CondRow2Component],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let n = node();
    @let many = n.children.length > 1;
    <div
      [class]="'bgrp op-' + n.op + (depth() === 0 ? ' root' : '')"
      [attr.data-depth]="depth()"
    >
      <div class="bgrp-rail">
        <span class="bgrp-line"></span>
        @if (many) {
          <button
            class="bgrp-op"
            (click)="op.emit({ k: 'upd', id: n.id, patch: { op: n.op === 'AND' ? 'OR' : 'AND' } })"
            title="החלף וגם/או"
          >
            {{ n.op === 'AND' ? 'וגם' : 'או' }}
          </button>
        }
        <span class="bgrp-line"></span>
      </div>
      <div class="bgrp-kids">
        @if (depth() > 0) {
          <div class="bgrp-head">
            <span class="bgrp-tag">קבוצה</span>
            <span class="bgrp-hint">{{
              many ? (n.op === 'AND' ? 'כל התנאים בקבוצה חייבים להתקיים' : 'מספיק שאחד מהם יתקיים') : 'תנאי יחיד'
            }}</span>
            <button
              class="bgrp-rm"
              (click)="op.emit({ k: 'rm', id: n.id })"
              title="הסר קבוצה"
            >
              <svg
                st-icon
                name="close"
                [size]="13"
              ></svg>
            </button>
          </div>
        }
        @for (c of n.children; track c.id) {
          @if (c.type === 'group') {
            <st-bracket-group
              [node]="$any(c)"
              [depth]="depth() + 1"
              [scopeChats]="scopeChats()"
              (op)="op.emit($event)"
            />
          } @else {
            <st-cond-row2
              [node]="$any(c)"
              [scopeChats]="scopeChats()"
              [canRemove]="many || depth() > 0"
              (patch)="op.emit({ k: 'upd', id: c.id, patch: $event })"
              (remove)="op.emit({ k: 'rm', id: c.id })"
            />
          }
        }
        @if (!n.children.length) {
          <div class="bgrp-empty">קבוצה ריקה</div>
        }
        <div class="bgrp-add">
          <button (click)="op.emit({ k: 'add', groupId: n.id, child: mkCond() })">
            <svg
              st-icon
              name="plus"
              [size]="13"
            ></svg>
            תנאי
          </button>
          <button (click)="op.emit({ k: 'add', groupId: n.id, child: mkGroup(n.op === 'AND' ? 'OR' : 'AND') })">
            <svg
              st-icon
              name="plus"
              [size]="13"
            ></svg>
            קבוצה
          </button>
        </div>
      </div>
    </div>`,
})
export class BracketGroupComponent {
  readonly node = input.required<QGroup>();
  readonly depth = input(0);
  readonly scopeChats = input<any[]>([]);
  readonly op = output<TreeOp>();
  mkCond = () => newCond();
  mkGroup = (o: 'AND' | 'OR') => newGroup(o);
}
