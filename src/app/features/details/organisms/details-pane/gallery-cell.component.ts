import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
import { isMediaKind, fileKindColor, fileKindIcon } from '@core/domain/file-kinds.util';

/** Molecule · one gallery tile */
@Component({
  selector: 'app-gallery-cell',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './gallery-cell.component.scss',
  templateUrl: './gallery-cell.component.html',
})
export class GalleryCellComponent {
  public readonly $item = input.required<any>({ alias: 'item' });
  public readonly pick = output<void>();
  public readonly request = output<void>();
  public readonly ctx = output<MouseEvent>();
  public readonly REQ = ST_REQ_ICON;
  public readonly $media = computed(() => isMediaKind(this.$item().kind));
  public readonly $color = computed(() => fileKindColor(this.$item().kind));
  public readonly $icon = computed(() => fileKindIcon(this.$item().kind));
  public readonly $lbl = computed(() => {
    const g = this.$item();
    return g.kind === 'location' ? 'מיקום' : g.kind === 'audio' ? (g.voice ? 'הקלטה' : 'אודיו') : g.kind.toUpperCase();
  });
}
