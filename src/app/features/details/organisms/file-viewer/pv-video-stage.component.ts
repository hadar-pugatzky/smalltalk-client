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
import { pvFmt, pvHash, pvDurSec, pvDragSeek } from '@core/domain/file-content.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- video ---------- */
@Component({
  selector: 'app-pv-video-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-video-stage.component.scss',
  templateUrl: './pv-video-stage.component.html',
})
export class PvVideoStageComponent implements OnInit, OnDestroy {
  public readonly $item = input.required<any>({ alias: 'item' });
  private _$bar = viewChild<ElementRef<HTMLElement>>('bar');
  public pb!: Playback;
  public readonly fmt = pvFmt;
  public floor = Math.floor;
  public readonly $ar = computed(() => ['16/9', '9/16', '16/9', '4/3'][pvHash(this.$item().name) % 4]);
  public ngOnInit(): void {
    this.pb = new Playback(pvDurSec(this.$item().dur));
  }
  public seek(e: PointerEvent): void {
    pvDragSeek(e, this._$bar()!.nativeElement, this.pb.seek);
  }
  public ngOnDestroy(): void {
    this.pb?.destroy();
  }
}
