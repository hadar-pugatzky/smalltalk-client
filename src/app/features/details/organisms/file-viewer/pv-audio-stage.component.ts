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
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { Playback } from './playback.state';
import { TZ, D } from '@core/data/corpus.db';
import {
  pvFmt,
  pvTitle,
  pvDurSec,
  pvRand,
  pvHash,
  pvAudioLang,
  pvMakeVt,
  pvDragSeek,
} from '@core/domain/file-content.util';

/* ---------- audio (voice note / music) with transcript ---------- */
@Component({
  selector: 'st-pv-audio-stage',
  standalone: true,
  imports: [IconComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-audio-stage.component.scss',
  templateUrl: './pv-audio-stage.component.html',
})
export class PvAudioStageComponent implements OnInit, OnDestroy {
  readonly item = input.required<any>();
  readonly chat = input<any>(null);
  readonly tr = input('off');
  private wave = viewChild<ElementRef<HTMLElement>>('wave');
  pb!: Playback;
  readonly TZ = TZ;
  readonly fmt = pvFmt;
  readonly title = pvTitle;
  min100 = (v: number) => Math.min(100, v);
  ngOnInit(): void {
    this.pb = new Playback(pvDurSec(this.item().dur));
  }
  readonly music = computed(() => this.item().kind === 'music');
  readonly sender = computed<any>(() => D.P[this.item().sender]);
  readonly bars = computed(() => {
    const r = pvRand(pvHash(this.item().name));
    return Array.from({ length: 90 }, (_, i) => 12 + Math.abs(Math.sin(i * 0.37 + r() * 2)) * 70 + r() * 18);
  });
  readonly segs = computed<any[]>(() => {
    const it = this.item(),
      chat = this.chat();
    const vmsg = chat && it.msgId ? chat.days.flatMap((d: any) => d.msgs).find((x: any) => x.id === it.msgId) : null;
    const lang = vmsg && vmsg.vt ? vmsg.vt.lang : pvAudioLang(it, chat);
    return vmsg && vmsg.vt ? vmsg.vt.segs : lang ? pvMakeVt(it.name, it.dur, lang) : [];
  });
  readonly segLen = computed(() => pvDurSec(this.item().dur) / Math.max(1, this.segs().length));
  seek(e: PointerEvent): void {
    pvDragSeek(e, this.wave()!.nativeElement, this.pb.seek);
  }
  ngOnDestroy(): void {
    this.pb?.destroy();
  }
}
