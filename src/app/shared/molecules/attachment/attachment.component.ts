import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ReqCenterComponent } from './req-center.component';
import { AudioAttComponent } from './audio-att.component';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
import { isMediaKind, fileKindColor, fileKindIcon, fileKindLabel } from '@core/domain/file-kinds.util';
import { rqTip } from './attachment.util';
import { pvPages } from '@core/domain/file-content.util';

/** Molecule · any attachment: media tile, audio, or document card */
@Component({
  selector: 'app-attachment',
  standalone: true,
  imports: [IconComponent, ReqCenterComponent, AudioAttComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './attachment.component.scss',
  templateUrl: './attachment.component.html',
})
export class AttachmentComponent {
  public readonly $att = input.required<any>({ alias: 'att' });
  public readonly open = output<void>();
  public readonly request = output<void>();
  public readonly ctx = output<MouseEvent>();
  public readonly REQ = ST_REQ_ICON;
  public readonly $present = computed(() => this.$att().state === 'present');
  public readonly $media = computed(() => isMediaKind(this.$att().kind));
  public readonly $color = computed(() => fileKindColor(this.$att().kind));
  public readonly $icon = computed(() => fileKindIcon(this.$att().kind));
  public readonly $tip = computed(() => rqTip(this.$att().state));
  public readonly $sub = computed(() => {
    const a = this.$att();
    return [
      fileKindLabel(a.kind),
      a.kind === 'pdf' || a.kind === 'doc' ? pvPages(a) + ' עמ׳' : null,
      a.kind === 'ppt' && a.pages ? a.pages + ' שקפים' : null,
      a.kind === 'zip' && a.files ? a.files + ' קבצים' : null,
      a.size,
    ]
      .filter(Boolean)
      .join(' · ');
  });
}
