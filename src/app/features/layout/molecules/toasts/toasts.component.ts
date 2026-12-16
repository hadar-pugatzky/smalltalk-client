import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '@core/services/toast.service';
import { IconComponent } from '@shared/atoms/icon/icon.component';

/** Molecule · toast stack (with an optional undo action). */
@Component({
  selector: 'app-toasts',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './toasts.component.scss',
  templateUrl: './toasts.component.html',
})
export class ToastsComponent {
  public readonly service = inject(ToastService);
}
