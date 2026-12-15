import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { CondRow2Component } from './cond-row2.component';
import { QGroup } from '@core/types/query.types';
import { TreeOp } from '@features/search/types/query-builder.types';
import { newCond, newGroup } from '@core/domain/query.engine';

/** Organism · bracket group: the operator lives ON the bracket */
@Component({
  selector: 'st-bracket-group',
  standalone: true,
  imports: [IconComponent, CondRow2Component],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './bracket-group.component.scss',
  templateUrl: './bracket-group.component.html',
})
export class BracketGroupComponent {
  public readonly node = input.required<QGroup>();
  public readonly depth = input(0);
  public readonly scopeChats = input<any[]>([]);
  public readonly op = output<TreeOp>();
  public mkCond = () => newCond();
  public mkGroup = (o: 'AND' | 'OR') => newGroup(o);
}
