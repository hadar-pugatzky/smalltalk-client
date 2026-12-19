import { Component, ChangeDetectionStrategy, input, output, computed, inject } from '@angular/core';
import { PeopleStore } from '@core/state/people.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { WordChipsComponent } from '@features/complex-search/molecules/query-inputs/word-chips.component';
import { ValuePickerComponent } from '@features/complex-search/molecules/query-inputs/value-picker.component';
import { QueryCondition } from '@core/types/query.types';
import { OPERATORS, FIELDS, KINDS, LANGUAGES, OPERATOR_TONE, SEARCHABLE_FIELDS } from '@core/consts/query.consts';
import { PickOption } from '@features/complex-search/types/query-builder.types';
import { isCapsuleToken } from '@core/domain/capsules.util';

/** Molecule · condition row v2 (value first, actions on hover) */
@Component({
  selector: 'app-condition-row2',
  standalone: true,
  imports: [IconComponent, FormsModule, WordChipsComponent, ValuePickerComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './condition-row2.component.scss',
  templateUrl: './condition-row2.component.html',
})
export class ConditionRow2Component {
  private readonly _peopleStore = inject(PeopleStore);
  public readonly $node = input.required<QueryCondition>({ alias: 'node' });
  public readonly $canRemove = input(true, { alias: 'canRemove' });
  public readonly $scopeChats = input<any[]>([], { alias: 'scopeChats' });
  public readonly patch = output<any>();
  public readonly remove = output<void>();
  public readonly OPERATORS = OPERATORS;
  /** an old saved search may still hold a field that can no longer be searched */
  public readonly $fieldList = computed(() =>
    Object.entries(FIELDS).filter(([field]) => SEARCHABLE_FIELDS.includes(field) || field === this.$node().field),
  );
  public readonly kindList = Object.entries(KINDS);
  public readonly langOptions: PickOption[] = Object.entries(LANGUAGES).map(([id, label]) => ({ id, label }));
  public readonly $field = computed(() => FIELDS[this.$node().field] || FIELDS['content']);
  public readonly $tone = computed(() => OPERATOR_TONE[this.$node().operator] || 'must');
  public readonly $operators = computed(() => {
    const condition = this.$node();
    return this.$field().operators.filter(
      (operator) =>
        !(operator !== 'any' && condition.field === 'content' && (condition.words || []).some(isCapsuleToken)),
    );
  });
  public readonly $senderOptions = computed<PickOption[]>(() => {
    const ids = new Set<string>();
    this.$scopeChats().forEach((chat) => chat.participants.forEach((participant: string) => ids.add(participant)));
    return [...ids]
      .filter((id) => this._peopleStore.person(id))
      .map((id) => ({
        id,
        label: this._peopleStore.person(id).name,
        color: this._peopleStore.person(id).color,
      }));
  });
  public readonly $chatOptions = computed<PickOption[]>(() =>
    this.$scopeChats().map((chat) => ({
      id: chat.id,
      label: chat.title,
      color: chat.color,
      subtitle: chat.type === 'group' ? 'קבוצה' : 'שיחה',
    })),
  );
  public setField(field: string): void {
    this.patch.emit({ field: field, operator: FIELDS[field].operators[0], words: [], values: [] });
  }
  public setWords(words: string[]): void {
    this.patch.emit(
      words.some(isCapsuleToken) && this.$node().operator !== 'any'
        ? { words: words, operator: 'any' }
        : { words: words },
    );
  }
}
