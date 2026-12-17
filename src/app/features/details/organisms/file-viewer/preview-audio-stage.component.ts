import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  OnDestroy,
  input,
  viewChild,
  ElementRef,
  computed,
  inject,
} from '@angular/core';
import { PeopleStore } from '@core/state/people.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { Playback } from './playback.state';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { isVoiceTranscriptEnabled } from '@core/consts/file-content.consts';
import {
  previewFormat,
  previewTitle,
  previewDurationSeconds,
  previewRandom,
  previewHash,
  previewAudioLang,
  previewMakeVoiceTranscript,
  previewDragSeek,
} from '@core/domain/file-content.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- audio (voice note / music) with transcript ---------- */
@Component({
  selector: 'app-preview-audio-stage',
  standalone: true,
  imports: [StopClickDirective, IconComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './preview-audio-stage.component.scss',
  templateUrl: './preview-audio-stage.component.html',
})
export class PreviewAudioStageComponent implements OnInit, OnDestroy {
  private readonly _peopleStore = inject(PeopleStore);
  public readonly $item = input.required<any>({ alias: 'item' });
  public readonly $chat = input<any>(null, { alias: 'chat' });
  public readonly $translation = input('off', { alias: 'translation' });
  private _$wave = viewChild<ElementRef<HTMLElement>>('wave');
  public playback!: Playback;
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly format = previewFormat;
  public readonly title = previewTitle;
  public atMostHundred = (value: number) => Math.min(100, value);
  public ngOnInit(): void {
    this.playback = new Playback(previewDurationSeconds(this.$item().dur));
  }
  public readonly $music = computed(() => this.$item().kind === 'music');
  public readonly $sender = computed<any>(() => this._peopleStore.person(this.$item().sender));
  public readonly $bars = computed(() => {
    const random = previewRandom(previewHash(this.$item().name));
    return Array.from(
      { length: 90 },
      (_, index) => 12 + Math.abs(Math.sin(index * 0.37 + random() * 2)) * 70 + random() * 18,
    );
  });
  public readonly $segments = computed<any[]>(() => {
    const item = this.$item(),
      chat = this.$chat();
    const viewMessage =
      chat && item.msgId
        ? chat.days.flatMap((day: any) => day.msgs).find((message: any) => message.id === item.msgId)
        : null;
    const lang =
      viewMessage && viewMessage.voiceTranscript ? viewMessage.voiceTranscript.language : previewAudioLang(item, chat);
    /* hidden while the data has no real transcripts */
    if (!isVoiceTranscriptEnabled) {
      return [];
    }
    return viewMessage && viewMessage.voiceTranscript
      ? viewMessage.voiceTranscript.segments
      : lang
        ? previewMakeVoiceTranscript(item.name, item.dur, lang)
        : [];
  });
  public readonly $segmentLength = computed(
    () => previewDurationSeconds(this.$item().dur) / Math.max(1, this.$segments().length),
  );
  public seek(event: PointerEvent): void {
    previewDragSeek(event, this._$wave()!.nativeElement, this.playback.seek);
  }
  public ngOnDestroy(): void {
    this.playback?.destroy();
  }
}
