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
  selector: 'st-attachment',
  standalone: true,
  imports: [IconComponent, ReqCenterComponent, AudioAttComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './attachment.component.scss',
  templateUrl: './attachment.component.html',
})
export class AttachmentComponent {
  readonly att = input.required<any>();
  readonly open = output<void>();
  readonly request = output<void>();
  readonly ctx = output<MouseEvent>();
  readonly REQ = ST_REQ_ICON;
  readonly present = computed(() => this.att().state === 'present');
  readonly media = computed(() => isMediaKind(this.att().kind));
  readonly color = computed(() => fileKindColor(this.att().kind));
  readonly icon = computed(() => fileKindIcon(this.att().kind));
  readonly tip = computed(() => rqTip(this.att().state));
  readonly sub = computed(() => {
    const a = this.att();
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
