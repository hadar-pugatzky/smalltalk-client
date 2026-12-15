import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { CondRowComponent } from './cond-row.component';
import { QGroup } from '@core/types/query.types';
import { TreeOp } from '@features/search/types/query-builder.types';
import { newCond, newGroup } from '@core/domain/query.engine';

/** Organism · recursive AND/OR group */
@Component({
  selector: 'st-group-node',
  standalone: true,
  imports: [IconComponent, CondRowComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './group-node.component.scss',
  templateUrl: './group-node.component.html',
})
export class GroupNodeComponent {
  public readonly node = input.required<QGroup>();
  public readonly depth = input(0);
  public readonly scopeChats = input<any[]>([]);
  public readonly op = output<TreeOp>();
  public mkCond = () => newCond();
  public mkGroup = (o: 'AND' | 'OR') => newGroup(o);
}
