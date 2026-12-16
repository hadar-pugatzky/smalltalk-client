import { Component, ChangeDetectionStrategy, input, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { previewHash } from '@core/domain/file-content.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- image ---------- */
@Component({
  selector: 'app-preview-image-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './preview-image-stage.component.scss',
  templateUrl: './preview-image-stage.component.html',
})
export class PreviewImageStageComponent {
  public readonly $item = input.required<any>({ alias: 'item' });
  public readonly $zoom = signal(1);
  public readonly $rotation = signal(0);
  public readonly $pan = signal<[number, number]>([0, 0]);
  public drag: number[] | null = null;
  public max = Math.max;
  public min = Math.min;
  public round = Math.round;
  public readonly $aspectRatio = computed(() => ['4/3', '3/4', '16/9', '1/1'][previewHash(this.$item().name) % 4]);
  public onWheel(event: WheelEvent): void {
    this.$zoom.update((zoom) => Math.max(0.4, Math.min(5, +(zoom * (event.deltaY < 0 ? 1.12 : 0.9)).toFixed(2))));
  }
  public move(event: MouseEvent): void {
    if (this.drag && this.$zoom() > 1) {
      this.$pan.set([event.clientX - this.drag[0], event.clientY - this.drag[1]]);
    }
  }
  public reset(): void {
    this.$zoom.set(1);
    this.$rotation.set(0);
    this.$pan.set([0, 0]);
  }
}
