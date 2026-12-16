import { Component, ChangeDetectionStrategy, input, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { pvHash } from '@core/domain/file-content.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- image ---------- */
@Component({
  selector: 'app-pv-image-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-image-stage.component.scss',
  templateUrl: './pv-image-stage.component.html',
})
export class PvImageStageComponent {
  public readonly $item = input.required<any>({ alias: 'item' });
  public readonly $z = signal(1);
  public readonly $rot = signal(0);
  public readonly $pan = signal<[number, number]>([0, 0]);
  public drag: number[] | null = null;
  public max = Math.max;
  public min = Math.min;
  public round = Math.round;
  public readonly $ar = computed(() => ['4/3', '3/4', '16/9', '1/1'][pvHash(this.$item().name) % 4]);
  public onWheel(e: WheelEvent): void {
    this.$z.update((v) => Math.max(0.4, Math.min(5, +(v * (e.deltaY < 0 ? 1.12 : 0.9)).toFixed(2))));
  }
  public move(e: MouseEvent): void {
    if (this.drag && this.$z() > 1) {
      this.$pan.set([e.clientX - this.drag[0], e.clientY - this.drag[1]]);
    }
  }
  public reset(): void {
    this.$z.set(1);
    this.$rot.set(0);
    this.$pan.set([0, 0]);
  }
}
