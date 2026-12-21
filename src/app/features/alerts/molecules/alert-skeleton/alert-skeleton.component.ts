import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { ALERT_SKELETON_ROWS } from '@features/alerts/consts/alert-skeleton.consts';
import { AlertSkeletonKind } from '@features/alerts/types/alert-skeleton.types';

/** Molecule · placeholders in the shape of the alert lines, the rule cards or the rule form */
@Component({
  selector: 'app-alert-skeleton',
  standalone: true,
  imports: [SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './alert-skeleton.component.scss',
  templateUrl: './alert-skeleton.component.html',
  host: { 'aria-busy': 'true' },
})
export class AlertSkeletonComponent {
  public readonly $kind = input.required<AlertSkeletonKind>({ alias: 'kind' });
  public readonly rows = ALERT_SKELETON_ROWS;
}
