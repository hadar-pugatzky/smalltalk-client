import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ConditionRow2Component } from './condition-row2.component';
import { QueryGroup } from '@core/types/query.types';
import { TreeOperator } from '@features/complex-search/types/query-builder.types';
import { newCondition, newGroup } from '@core/domain/query.engine';

/** Organism · bracket group: the operator lives ON the bracket */
@Component({
  selector: 'app-bracket-group',
  standalone: true,
  imports: [IconComponent, ConditionRow2Component],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './bracket-group.component.scss',
  templateUrl: './bracket-group.component.html',
})
export class BracketGroupComponent {
  public readonly $node = input.required<QueryGroup>({ alias: 'node' });
  public readonly $depth = input(0, { alias: 'depth' });
  public readonly $scopeChats = input<any[]>([], { alias: 'scopeChats' });
  public readonly operator = output<TreeOperator>();
  public makeCondition = () => newCondition();
  public makeGroup = (operator: 'AND' | 'OR') => newGroup(operator);
}
