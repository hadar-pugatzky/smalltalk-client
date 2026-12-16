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
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- audio (voice note / music) with transcript ---------- */
@Component({
  selector: 'app-pv-audio-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pv-audio-stage.component.scss',
  templateUrl: './pv-audio-stage.component.html',
})
export class PvAudioStageComponent implements OnInit, OnDestroy {
  public readonly $item = input.required<any>({ alias: 'item' });
  public readonly $chat = input<any>(null, { alias: 'chat' });
  public readonly $tr = input('off', { alias: 'tr' });
  private _$wave = viewChild<ElementRef<HTMLElement>>('wave');
  public pb!: Playback;
  public readonly TZ = TZ;
  public readonly fmt = pvFmt;
  public readonly title = pvTitle;
  public min100 = (v: number) => Math.min(100, v);
  public ngOnInit(): void {
    this.pb = new Playback(pvDurSec(this.$item().dur));
  }
  public readonly $music = computed(() => this.$item().kind === 'music');
  public readonly $sender = computed<any>(() => D.P[this.$item().sender]);
  public readonly $bars = computed(() => {
    const r = pvRand(pvHash(this.$item().name));
    return Array.from({ length: 90 }, (_, i) => 12 + Math.abs(Math.sin(i * 0.37 + r() * 2)) * 70 + r() * 18);
  });
  public readonly $segs = computed<any[]>(() => {
    const it = this.$item(),
      chat = this.$chat();
    const vmsg = chat && it.msgId ? chat.days.flatMap((d: any) => d.msgs).find((x: any) => x.id === it.msgId) : null;
    const lang = vmsg && vmsg.vt ? vmsg.vt.lang : pvAudioLang(it, chat);
    return vmsg && vmsg.vt ? vmsg.vt.segs : lang ? pvMakeVt(it.name, it.dur, lang) : [];
  });
  public readonly $segLen = computed(() => pvDurSec(this.$item().dur) / Math.max(1, this.$segs().length));
  public seek(e: PointerEvent): void {
    pvDragSeek(e, this._$wave()!.nativeElement, this.pb.seek);
  }
  public ngOnDestroy(): void {
    this.pb?.destroy();
  }
}
