import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { REQUEST_SEND_ICON } from '@shared/consts/attachment.consts';
import { requestTip } from './attachment.util';

/** Atom · "request this file" centre button (or the not-requestable tip) */
@Component({
  selector: 'app-request-center',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './request-center.component.scss',
  templateUrl: './request-center.component.html',
})
export class RequestCenterComponent {
  public readonly $state = input('', { alias: 'state' });
  public readonly $what = input('', { alias: 'what' });
  public readonly request = output<void>();
  public readonly REQUEST = REQUEST_SEND_ICON;
  public readonly $tip = computed(() => requestTip(this.$state(), this.$what()));
}
