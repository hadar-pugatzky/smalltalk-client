import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  OnDestroy,
  input,
  viewChild,
  ElementRef,
  computed,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { Playback } from './playback.state';
import { previewFormat, previewHash, previewDurationSeconds, previewDragSeek } from '@core/domain/file-content.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- video ---------- */
@Component({
  selector: 'app-preview-video-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './preview-video-stage.component.scss',
  templateUrl: './preview-video-stage.component.html',
})
export class PreviewVideoStageComponent implements OnInit, OnDestroy {
  public readonly $item = input.required<any>({ alias: 'item' });
  private _$bar = viewChild<ElementRef<HTMLElement>>('bar');
  public playback!: Playback;
  public readonly format = previewFormat;
  public floor = Math.floor;
  public readonly $aspectRatio = computed(() => ['16/9', '9/16', '16/9', '4/3'][previewHash(this.$item().name) % 4]);
  public ngOnInit(): void {
    this.playback = new Playback(previewDurationSeconds(this.$item().dur));
  }
  public seek(event: PointerEvent): void {
    previewDragSeek(event, this._$bar()!.nativeElement, this.playback.seek);
  }
  public ngOnDestroy(): void {
    this.playback?.destroy();
  }
}
