import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
import { isMediaKind, fileKindColor, fileKindIcon, fileKindLabel } from '@core/domain/file-kinds.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- file not on the device ---------- */
@Component({
  selector: 'app-pv-missing-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './pv-missing-stage.component.scss',
  templateUrl: './pv-missing-stage.component.html',
})
export class PvMissingStageComponent {
  public readonly $item = input.required<any>({ alias: 'item' });
  public readonly request = output<void>();
  public readonly REQ = ST_REQ_ICON;
  public readonly $rq = computed(() => this.$item().state === 'requestable');
  public readonly $media = computed(() => isMediaKind(this.$item().kind));
  public readonly $color = computed(() => fileKindColor(this.$item().kind));
  public readonly $icon = computed(() => fileKindIcon(this.$item().kind));
  public readonly $label = computed(() => fileKindLabel(this.$item().kind));
}
