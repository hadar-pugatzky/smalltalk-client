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
import { corpus, TIME_ZONE, describe } from '@core/data/corpus.db';
import { directionOf, fileKindIcon } from '@core/domain/file-kinds.util';
import { nameTranslation, phraseTranslation } from '@core/domain/name-translate.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { HighlightOrComponent } from '@shared/atoms/highlight/highlight-or.component';
import { countMatches } from '@shared/atoms/highlight/highlight.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { ReadTicksComponent } from '@shared/molecules/read-ticks/read-ticks.component';
import { AttachmentComponent } from '@shared/molecules/attachment/attachment.component';
import { MessageExtrasComponent } from '@features/conversation/molecules/message-extras/message-extras.component';
import { Chat } from '@core/types/corpus.types';
import { CAPSULE_KINDS } from '@features/conversation/consts/message.consts';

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
      n: page.n,
      key: page.n + '-' + start,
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
  public readonly $message = input.required<any>({ alias: 'message' });
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly $search = input('', { alias: 'search' });
  public readonly $currentMatch = input(-1, { alias: 'currentMatch' });
  public readonly $matchBase = input(0, { alias: 'matchBase' });
  public readonly $complexSearchTerms = input<string[]>([], { alias: 'complexSearchTerms' });
  public readonly $complexSearchCurrent = input(false, { alias: 'complexSearchCurrent' });
  public readonly $smartSummaryMark = input<string | null>(null, { alias: 'smartSummaryMark' });
  public readonly $translationOn = input(false, { alias: 'translationOn' });
  public readonly $translationState = input<'idle' | 'loading' | 'done'>('idle', { alias: 'translationState' });
  public readonly $marked = input(false, { alias: 'marked' });
  /** registry of rendered rows (conversation uses it for scrolling / visibility scans) */
  public readonly $rowRegistry = input<Record<string, HTMLElement>>({}, { alias: 'rowRegistry' });
  public readonly context = output<MouseEvent>();
  public readonly openAttachment = output<any>();
  public readonly request = output<any>();
  public readonly jump = output<string>();

  private _host = inject(ElementRef<HTMLElement>);
  private _$voiceTranscriptRef = viewChild<ElementRef<HTMLElement>>('voiceTranscript');
  public readonly $voiceTranscriptOpen = signal(false);
  public readonly $voiceTranscriptLong = signal(false);
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly people = corpus.P;
  public readonly kindIcon = fileKindIcon;
  public readonly describe = describe;

  public ngOnInit(): void {
    queueMicrotask(() => {
      const element = (this._host.nativeElement as HTMLElement).querySelector('.msg-row') as HTMLElement;
      if (element) {
        this.$rowRegistry()[this.$message().id] = element;
      }
    });
  }
  public ngOnDestroy(): void {
    const registry = this.$rowRegistry(),
      id = this.$message().id,
      element = registry[id];
    if (element && !element.isConnected) {
      delete registry[id];
    }
  }
  public ngAfterViewChecked(): void {
    const element = this._$voiceTranscriptRef()?.nativeElement;
    if (element && !this.$voiceTranscriptOpen()) {
      const isLong = element.scrollHeight > element.clientHeight + 1;
      if (isLong !== this.$voiceTranscriptLong()) {
        queueMicrotask(() => this.$voiceTranscriptLong.set(isLong));
      }
    }
  }

  public readonly $sender = computed<any>(() => corpus.P[this.$message().sender]);
  public readonly $showSender = computed(() => this.$chat().type === 'group' && this.$message().dir === 'in');
  public readonly $hasText = computed(() => !!this.$message().text);
  public readonly $hasTerms = computed(() => !!(this.$complexSearchTerms() && this.$complexSearchTerms().length));
  public readonly $translationLoading = computed(
    () => this.$translationOn() && this.$hasText() && this.$translationState() === 'loading',
  );
  public readonly $translationShown = computed(
    () => this.$translationOn() && this.$hasText() && this.$translationState() === 'done',
  );
  public readonly $translationDone = computed(() => this.$translationOn() && this.$translationState() === 'done');
  public readonly $textDirection = computed(() => (this.$message().text ? directionOf(this.$message().text) : 'rtl'));
  private _termHit = (text: string) =>
    !!text && this.$complexSearchTerms().some((term) => term && text.toLowerCase().includes(term.toLowerCase()));
  public readonly $voiceTranscriptMatches = computed(() =>
    this.$search() ? countMatches(this.$message().vtText, this.$search()) : 0,
  );
  public readonly $voiceTranscriptHit = computed(() =>
    this.$search() ? this.$voiceTranscriptMatches() > 0 : this.$hasTerms() && this._termHit(this.$message().vtText),
  );
  public readonly $voiceTranscriptBase = computed(
    () => this.$matchBase() + (this.$search() ? countMatches(this.$message().text, this.$search()) : 0),
  );
  public readonly $fileContentBase = computed(() => this.$voiceTranscriptBase() + this.$voiceTranscriptMatches());
  public readonly $fileContentMatches = computed(() =>
    this.$search() ? countMatches(this.$message().fc ? this.$message().fc.text : '', this.$search()) : 0,
  );
  public readonly $fileContentHit = computed(() =>
    this.$search()
      ? this.$fileContentMatches() > 0
      : this.$hasTerms() && this._termHit(this.$message().fc ? this.$message().fc.text : ''),
  );
  public readonly $fileContentPages = computed(() => {
    const message = this.$message(),
      search = this.$search();
    if (!message.fc || !this.$fileContentHit()) {
      return [];
    }
    const query = search.toLowerCase(),
      out: any[] = [];
    message.fc.pages.reduce((base: number, page: any) => {
      if (!search) {
        if (this._termHit(page.text)) {
          out.push({ ...page, key: page.n, base: base });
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
    this.$search()
      ? countMatches(this.$message().stkText, this.$search()) > 0
      : this.$hasTerms() && this._termHit(this.$message().stkText),
  );
  public readonly $hasPhrase = computed(() => {
    const message = this.$message();
    return !!(
      (message.loc && (phraseTranslation(message.loc.name) || phraseTranslation(message.loc.addr))) ||
      (message.poll && phraseTranslation(message.poll.q))
    );
  });
  public readonly $voiceTranscriptShowTranslation = computed(
    () =>
      this.$translationOn() && !!this.$message().vt && this.$translationState() === 'done' && !!this.$message().vtTr,
  );
  public readonly $voiceTranscriptLoad = computed(
    () =>
      this.$translationOn() && !!this.$message().vt && this.$translationState() === 'loading' && !!this.$message().vtTr,
  );
  public readonly $voiceTranscriptMain = computed(() =>
    this.$voiceTranscriptShowTranslation() ? this.$message().vtTr : this.$message().vtText,
  );
  public readonly $voiceTranscriptMainHit = computed(() =>
    this.$voiceTranscriptShowTranslation() ? false : this.$voiceTranscriptHit(),
  );
  public readonly $nameTranslation = computed(() => {
    const message = this.$message();
    return this.$translationOn() && message.attach && !(message.attach.kind === 'audio' && message.attach.voice)
      ? nameTranslation(message.attach.name)
      : null;
  });
  public readonly $bubbleClasses = computed(() => {
    const message = this.$message();
    return (
      'bubble' +
      (this.$marked() ? ' marked' : '') +
      (this.$complexSearchCurrent() ? ' cx-cur' : '') +
      (this.$smartSummaryMark() ? ' ss-' + this.$smartSummaryMark() : '') +
      (message.sticker ? ' sticker' : '') +
      (message.attach && this.$hasText() && CAPSULE_KINDS.includes(message.attach.kind) ? ' cap' : '')
    );
  });
}
