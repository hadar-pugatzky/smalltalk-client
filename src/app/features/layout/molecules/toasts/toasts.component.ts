import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '@core/services/toast.service';
import { IconComponent } from '@shared/atoms/icon/icon.component';

/** Molecule · toast stack (with an optional undo action). */
@Component({
  selector: 'st-toasts',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` <div class="toasts">
    @for (t of svc.toasts(); track t.id) {
      <div class="toast">
        <span class="tic"
          ><svg
            st-icon
            [name]="t.icon"
            [size]="18"
          ></svg></span
        >{{ t.text }}
        @if (t.action) {
          <button
            class="toast-act"
            (click)="t.action.onClick(); svc.dismiss(t.id)"
          >
            {{ t.action.label }}
          </button>
        }
      </div>
    }
  </div>`,
})
export class ToastsComponent {
  readonly svc = inject(ToastService);
}
