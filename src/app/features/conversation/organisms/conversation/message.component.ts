import { countWhile, indexesOf } from '@core/domain/text-scan.util';
import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { PeopleStore } from '@core/state/people.store';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { describe } from '@core/domain/message-description.util';
import { directionOf, fileKindIcon } from '@core/domain/file-kinds.util';
import { nameTranslation, phraseTranslation } from '@core/domain/name-translate.util';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { HighlightOrComponent } from '@shared/atoms/highlight/highlight-or.component';
import { countMatches } from '@shared/atoms/highlight/highlight.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { ReadTicksComponent } from '@shared/molecules/read-ticks/read-ticks.component';
import { AttachmentComponent } from '@shared/molecules/attachment/attachment.component';
import { MessageExtrasComponent } from '@features/conversation/molecules/message-extras/message-extras.component';
import { Chat, Message } from '@core/types/chat.types';
import { CAPTIONED_KINDS } from '@features/conversation/consts/message.consts';

/** Organism part · one message bubble: sender, quote, text / translation, attachments, transcript, in-file matches, ticks */
/* snippet windows around the matches of one file page; close matches share a window */
function fileContentWindows(page: any, position: number[], queryLength: number, base: number, start = 0): any[] {
  if (start >= position.length) {
    return [];
  }
  const spaceStart = page.text.indexOf(' ', Math.max(0, position[start] - 45));
  const windowStart =
    position[start] - 45 > 0 && spaceStart !== -1 && spaceStart < position[start]
      ? spaceStart + 1
      : Math.max(0, position[start] - 45);
  const rawEnd = Math.min(page.text.length, position[start] + queryLength + 70);
  const windowEnd =
    start +
    1 +
    countWhile(position.length - start - 1, (offset) => {
      const nextIndex = start + 1 + offset;
      return (
        position[nextIndex] - (position[nextIndex - 1] + queryLength) <= 30 &&
        position[nextIndex] + queryLength <= rawEnd
      );
    });
  const spaceEnd = rawEnd < page.text.length ? page.text.lastIndexOf(' ', rawEnd) : -1;
  const end = rawEnd < page.text.length && spaceEnd > position[windowEnd - 1] + queryLength ? spaceEnd : rawEnd;
  return [
    {
      number: page.number,
      key: page.number + '-' + start,
      base: base + start,
      text: (windowStart > 0 ? '… ' : '') + page.text.slice(windowStart, end) + (end < page.text.length ? ' …' : ''),
    },
    ...fileContentWindows(page, position, queryLength, base, windowEnd),
  ];
}

@Component({
  selector: 'app-message',
  standalone: true,
  imports: [
    AvatarComponent,
    IconComponent,
    HighlightOrComponent,
    PersonNameComponent,
    ReadTicksComponent,
    AttachmentComponent,
    MessageExtrasComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './message.component.scss',
  templateUrl: './message.component.html',
})
export class MessageComponent implements OnInit, OnDestroy, AfterViewChecked {
  private readonly _peopleStore = inject(PeopleStore);
  public readonly $message = input.required<Message>({ alias: 'message' });
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly $searchTerm = input('', { alias: 'searchTerm' });
  public readonly $activeMatchIndex = input(-1, { alias: 'activeMatchIndex' });
  public readonly $firstMatchIndex = input(0, { alias: 'firstMatchIndex' });
  public readonly $complexSearchTerms = input<string[]>([], { alias: 'complexSearchTerms' });
  public readonly $isActiveComplexSearchResult = input(false, { alias: 'isActiveComplexSearchResult' });
  public readonly $smartSummaryCategory = input<string | null>(null, { alias: 'smartSummaryCategory' });
  public readonly $isTranslationEnabled = input(false, { alias: 'isTranslationEnabled' });
  public readonly $translationStatus = input<'idle' | 'loading' | 'done'>('idle', { alias: 'translationStatus' });
  public readonly $isHighlighted = input(false, { alias: 'isHighlighted' });
  /** the last message of a run from one sender: it carries the sender's avatar, as in WhatsApp */
  public readonly $isLastInRun = input(true, { alias: 'isLastInRun' });
  /** registry of rendered rows (conversation uses it for scrolling / visibility scans) */
  public readonly $messageRowElements = input<Record<string, HTMLElement>>({}, { alias: 'messageRowElements' });
  public readonly contextMenuOpened = output<MouseEvent>();
  public readonly attachmentOpened = output<any>();
  public readonly fileRequested = output<any>();
  public readonly jumpToMessage = output<string>();

  private _host = inject(ElementRef<HTMLElement>);
  private _$voiceTranscriptRef = viewChild<ElementRef<HTMLElement>>('voiceTranscript');
  public readonly $isVoiceTranscriptExpanded = signal(false);
  public readonly $isVoiceTranscriptOverflowing = signal(false);
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly $people = this._peopleStore.people;
  public readonly fileKindIcon = fileKindIcon;
  public readonly describeMessage = describe;

  public ngOnInit(): void {
    queueMicrotask(() => {
      const element = (this._host.nativeElement as HTMLElement).querySelector('.message-row') as HTMLElement;
      if (element) {
        this.$messageRowElements()[this.$message().id] = element;
      }
    });
  }
  public ngOnDestroy(): void {
    const registry = this.$messageRowElements(),
      id = this.$message().id,
      element = registry[id];
    if (element && !element.isConnected) {
      delete registry[id];
    }
  }
  public ngAfterViewChecked(): void {
    const element = this._$voiceTranscriptRef()?.nativeElement;
    if (element && !this.$isVoiceTranscriptExpanded()) {
      const isLong = element.scrollHeight > element.clientHeight + 1;
      if (isLong !== this.$isVoiceTranscriptOverflowing()) {
        queueMicrotask(() => this.$isVoiceTranscriptOverflowing.set(isLong));
      }
    }
  }

  public readonly $sender = computed<any>(() => this._peopleStore.person(this.$message().sender));
  public readonly $showSender = computed(() => this.$chat().type === 'group' && this.$message().dir === 'in');
  public readonly $hasAvatarSlot = this.$showSender;
  public readonly $hasText = computed(() => !!this.$message().text);
  public readonly $hasTerms = computed(() => !!(this.$complexSearchTerms() && this.$complexSearchTerms().length));
  public readonly $translationLoading = computed(
    () => this.$isTranslationEnabled() && this.$hasText() && this.$translationStatus() === 'loading',
  );
  public readonly $translationShown = computed(
    () => this.$isTranslationEnabled() && this.$hasText() && this.$translationStatus() === 'done',
  );
  public readonly $translationDone = computed(
    () => this.$isTranslationEnabled() && this.$translationStatus() === 'done',
  );
  public readonly $textDirection = computed(() => (this.$message().text ? directionOf(this.$message().text) : 'rtl'));
  private _termHit = (text: string) =>
    !!text && this.$complexSearchTerms().some((term) => term && text.toLowerCase().includes(term.toLowerCase()));
  public readonly $voiceTranscriptMatches = computed(() =>
    this.$searchTerm() ? countMatches(this.$message().voiceTranscriptText, this.$searchTerm()) : 0,
  );
  public readonly $voiceTranscriptHit = computed(() =>
    this.$searchTerm()
      ? this.$voiceTranscriptMatches() > 0
      : this.$hasTerms() && this._termHit(this.$message().voiceTranscriptText),
  );
  public readonly $voiceTranscriptBase = computed(
    () => this.$firstMatchIndex() + (this.$searchTerm() ? countMatches(this.$message().text, this.$searchTerm()) : 0),
  );
  public readonly $fileContentBase = computed(() => this.$voiceTranscriptBase() + this.$voiceTranscriptMatches());
  public readonly $fileContentMatches = computed(() =>
    this.$searchTerm()
      ? countMatches(this.$message().fileContent ? this.$message().fileContent.text : '', this.$searchTerm())
      : 0,
  );
  public readonly $fileContentHit = computed(() =>
    this.$searchTerm()
      ? this.$fileContentMatches() > 0
      : this.$hasTerms() && this._termHit(this.$message().fileContent ? this.$message().fileContent.text : ''),
  );
  public readonly $fileContentPages = computed(() => {
    const message = this.$message(),
      searchTerm = this.$searchTerm();
    if (!message.fileContent || !this.$fileContentHit()) {
      return [];
    }
    const query = searchTerm.toLowerCase(),
      out: any[] = [];
    message.fileContent.pages.reduce((base: number, page: any) => {
      if (!searchTerm) {
        if (this._termHit(page.text)) {
          out.push({ ...page, key: page.number, base: base });
        }
        return base;
      }
      const position = indexesOf(page.text.toLowerCase(), query);
      out.push(...fileContentWindows(page, position, query.length, base));
      return base + position.length;
    }, this.$fileContentBase());
    return out;
  });
  public readonly $stickerHit = computed(() =>
    this.$searchTerm()
      ? countMatches(this.$message().stickerText, this.$searchTerm()) > 0
      : this.$hasTerms() && this._termHit(this.$message().stickerText),
  );
  public readonly $hasPhrase = computed(() => {
    const message = this.$message();
    return !!(
      (message.location && (phraseTranslation(message.location.name) || phraseTranslation(message.location.address))) ||
      (message.poll && phraseTranslation(message.poll.question))
    );
  });
  public readonly $voiceTranscriptShowTranslation = computed(
    () =>
      this.$isTranslationEnabled() &&
      !!this.$message().voiceTranscript &&
      this.$translationStatus() === 'done' &&
      !!this.$message().voiceTranscriptTranslation,
  );
  public readonly $voiceTranscriptLoad = computed(
    () =>
      this.$isTranslationEnabled() &&
      !!this.$message().voiceTranscript &&
      this.$translationStatus() === 'loading' &&
      !!this.$message().voiceTranscriptTranslation,
  );
  public readonly $voiceTranscriptMain = computed(() =>
    this.$voiceTranscriptShowTranslation()
      ? this.$message().voiceTranscriptTranslation
      : this.$message().voiceTranscriptText,
  );
  public readonly $voiceTranscriptMainHit = computed(() =>
    this.$voiceTranscriptShowTranslation() ? false : this.$voiceTranscriptHit(),
  );
  public readonly $nameTranslation = computed(() => {
    const message = this.$message();
    return this.$isTranslationEnabled() && message.attach && !(message.attach.kind === 'audio' && message.attach.voice)
      ? nameTranslation(message.attach.name)
      : null;
  });
  public readonly $bubbleClasses = computed(() => {
    const message = this.$message();
    return (
      'bubble' +
      (this.$isHighlighted() ? ' marked' : '') +
      (this.$isActiveComplexSearchResult() ? ' complex-match-current' : '') +
      (this.$smartSummaryCategory() ? ' smart-summary-' + this.$smartSummaryCategory() : '') +
      (message.sticker ? ' sticker' : '') +
      (message.attach && this.$hasText() && CAPTIONED_KINDS.includes(message.attach.kind) ? ' has-caption' : '')
    );
  });
}
