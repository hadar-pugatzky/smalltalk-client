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

/* ---------- video ---------- */
@Component({
  selector: 'st-pv-video-stage',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-video-stage.component.scss',
  templateUrl: './pv-video-stage.component.html',
})
export class PvVideoStageComponent implements OnInit, OnDestroy {
  readonly item = input.required<any>();
  private bar = viewChild<ElementRef<HTMLElement>>('bar');
  pb!: Playback;
  readonly fmt = pvFmt;
  floor = Math.floor;
  readonly ar = computed(() => ['16/9', '9/16', '16/9', '4/3'][pvHash(this.item().name) % 4]);
  ngOnInit(): void {
    this.pb = new Playback(pvDurSec(this.item().dur));
  }
  seek(e: PointerEvent): void {
    pvDragSeek(e, this.bar()!.nativeElement, this.pb.seek);
  }
  ngOnDestroy(): void {
    this.pb?.destroy();
  }
}
