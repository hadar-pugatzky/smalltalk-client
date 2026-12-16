import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { REQUEST_SEND_ICON } from '@shared/consts/attachment.consts';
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
  public readonly context = output<MouseEvent>();
  public readonly REQUEST = REQUEST_SEND_ICON;
  public readonly $media = computed(() => isMediaKind(this.$item().kind));
  public readonly $color = computed(() => fileKindColor(this.$item().kind));
  public readonly $icon = computed(() => fileKindIcon(this.$item().kind));
  public readonly $label = computed(() => {
    const item = this.$item();
    return item.kind === 'location'
      ? 'מיקום'
      : item.kind === 'audio'
        ? item.voice
          ? 'הקלטה'
          : 'אודיו'
        : item.kind.toUpperCase();
  });
}
