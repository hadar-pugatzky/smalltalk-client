import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
import { rqTip } from './attachment.util';

/** Atom · "request this file" centre button (or the not-requestable tip) */
@Component({
  selector: 'app-req-center',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './req-center.component.scss',
  templateUrl: './req-center.component.html',
})
export class ReqCenterComponent {
  public readonly $state = input('', { alias: 'state' });
  public readonly $what = input('', { alias: 'what' });
  public readonly request = output<void>();
  public readonly REQ = ST_REQ_ICON;
  public readonly $tip = computed(() => rqTip(this.$state(), this.$what()));
}
