import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { RequestCenterComponent } from './request-center.component';
import { AudioAttachmentComponent } from './audio-attachment.component';
import { REQUEST_SEND_ICON } from '@shared/consts/attachment.consts';
import { isMediaKind, fileKindColor, fileKindIcon, fileKindLabel } from '@core/domain/file-kinds.util';
import { requestTip } from './attachment.util';
import { previewPages } from '@core/domain/file-content.util';

/** Molecule · any attachment: media tile, audio, or document card */
@Component({
  selector: 'app-attachment',
  standalone: true,
  imports: [IconComponent, RequestCenterComponent, AudioAttachmentComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './attachment.component.scss',
  templateUrl: './attachment.component.html',
})
export class AttachmentComponent {
  public readonly $attachment = input.required<any>({ alias: 'attachment' });
  public readonly open = output<void>();
  public readonly request = output<void>();
  public readonly context = output<MouseEvent>();
  public readonly REQUEST = REQUEST_SEND_ICON;
  public readonly $present = computed(() => this.$attachment().state === 'present');
  public readonly $media = computed(() => isMediaKind(this.$attachment().kind));
  public readonly $color = computed(() => fileKindColor(this.$attachment().kind));
  public readonly $icon = computed(() => fileKindIcon(this.$attachment().kind));
  public readonly $tip = computed(() => requestTip(this.$attachment().state));
  public readonly $subtitle = computed(() => {
    const attachment = this.$attachment();
    return [
      fileKindLabel(attachment.kind),
      attachment.kind === 'pdf' || attachment.kind === 'doc' ? previewPages(attachment) + ' עמ׳' : null,
      attachment.kind === 'ppt' && attachment.pages ? attachment.pages + ' שקפים' : null,
      attachment.kind === 'zip' && attachment.files ? attachment.files + ' קבצים' : null,
      attachment.size,
    ]
      .filter(Boolean)
      .join(' · ');
  });
}
