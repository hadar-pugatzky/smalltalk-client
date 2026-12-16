import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { REQUEST_SEND_ICON } from '@shared/consts/attachment.consts';
import { isMediaKind, fileKindColor, fileKindIcon, fileKindLabel } from '@core/domain/file-kinds.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- file not on the device ---------- */
@Component({
  selector: 'app-preview-missing-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './preview-missing-stage.component.scss',
  templateUrl: './preview-missing-stage.component.html',
})
export class PreviewMissingStageComponent {
  public readonly $item = input.required<any>({ alias: 'item' });
  public readonly request = output<void>();
  public readonly REQUEST = REQUEST_SEND_ICON;
  public readonly $request = computed(() => this.$item().state === 'requestable');
  public readonly $media = computed(() => isMediaKind(this.$item().kind));
  public readonly $color = computed(() => fileKindColor(this.$item().kind));
  public readonly $icon = computed(() => fileKindIcon(this.$item().kind));
  public readonly $label = computed(() => fileKindLabel(this.$item().kind));
}
