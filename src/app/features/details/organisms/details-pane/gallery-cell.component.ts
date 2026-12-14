import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
import { isMediaKind, fileKindColor, fileKindIcon } from '@core/domain/file-kinds.util';

/** Molecule · one gallery tile */
@Component({
  selector: 'st-gallery-cell',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './gallery-cell.component.scss',
  templateUrl: './gallery-cell.component.html',
})
export class GalleryCellComponent {
  readonly item = input.required<any>();
  readonly pick = output<void>();
  readonly request = output<void>();
  readonly ctx = output<MouseEvent>();
  readonly REQ = ST_REQ_ICON;
  readonly media = computed(() => isMediaKind(this.item().kind));
  readonly color = computed(() => fileKindColor(this.item().kind));
  readonly icon = computed(() => fileKindIcon(this.item().kind));
  readonly lbl = computed(() => {
    const g = this.item();
    return g.kind === 'location' ? 'מיקום' : g.kind === 'audio' ? (g.voice ? 'הקלטה' : 'אודיו') : g.kind.toUpperCase();
  });
}
