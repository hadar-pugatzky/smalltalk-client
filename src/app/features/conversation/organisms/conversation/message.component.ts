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
import { D, TZ, describe } from '@core/data/corpus.db';
import { dirOf, fileKindIcon } from '@core/domain/file-kinds.util';
import { nameTr, phraseTr } from '@core/domain/name-translate.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { HlOrComponent } from '@shared/atoms/highlight/highlight-or.component';
import { countMatches } from '@shared/atoms/highlight/highlight.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { ReadTicksComponent } from '@shared/molecules/read-ticks/read-ticks.component';
import { AttachmentComponent } from '@shared/molecules/attachment/attachment.component';
import { MsgExtrasComponent } from '@features/conversation/molecules/msg-extras/msg-extras.component';
import { Chat } from '@core/types/corpus.types';
import { CAP_KINDS } from '@features/conversation/consts/message.consts';

/** Organism part · one message bubble: sender, quote, text / translation, attachments, transcript, in-file matches, ticks */
/* snippet windows around the matches of one file page; close matches share a window */
function fcWindows(p: any, pos: number[], qLen: number, b: number, k = 0): any[] {
  if (k >= pos.length) {
    return [];
  }
  const sp0 = p.text.indexOf(' ', Math.max(0, pos[k] - 45));
  const st = pos[k] - 45 > 0 && sp0 !== -1 && sp0 < pos[k] ? sp0 + 1 : Math.max(0, pos[k] - 45);
  const en0 = Math.min(p.text.length, pos[k] + qLen + 70);
  const j =
    k +
    1 +
    countWhile(pos.length - k - 1, (d) => {
      const jj = k + 1 + d;
      return pos[jj] - (pos[jj - 1] + qLen) <= 30 && pos[jj] + qLen <= en0;
    });
  const spEnd = en0 < p.text.length ? p.text.lastIndexOf(' ', en0) : -1;
  const en = en0 < p.text.length && spEnd > pos[j - 1] + qLen ? spEnd : en0;
  return [
    {
      n: p.n,
      key: p.n + '-' + k,
      base: b + k,
      text: (st > 0 ? '… ' : '') + p.text.slice(st, en) + (en < p.text.length ? ' …' : ''),
    },
    ...fcWindows(p, pos, qLen, b, j),
  ];
}

@Component({
  selector: 'app-message',
  standalone: true,
  imports: [
    IconComponent,
    HlOrComponent,
    PersonNameComponent,
    ReadTicksComponent,
    AttachmentComponent,
    MsgExtrasComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './message.component.scss',
  templateUrl: './message.component.html',
})
export class MessageComponent implements OnInit, OnDestroy, AfterViewChecked {
  public readonly $m = input.required<any>({ alias: 'm' });
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly $search = input('', { alias: 'search' });
  public readonly $curMatch = input(-1, { alias: 'curMatch' });
  public readonly $matchBase = input(0, { alias: 'matchBase' });
  public readonly $cxTerms = input<string[]>([], { alias: 'cxTerms' });
  public readonly $cxCur = input(false, { alias: 'cxCur' });
  public readonly $ssMark = input<string | null>(null, { alias: 'ssMark' });
  public readonly $transOn = input(false, { alias: 'transOn' });
  public readonly $trState = input<'idle' | 'loading' | 'done'>('idle', { alias: 'trState' });
  public readonly $marked = input(false, { alias: 'marked' });
  /** registry of rendered rows (conversation uses it for scrolling / visibility scans) */
  public readonly $rowRegistry = input<Record<string, HTMLElement>>({}, { alias: 'rowRegistry' });
  public readonly ctx = output<MouseEvent>();
  public readonly openAtt = output<any>();
  public readonly request = output<any>();
  public readonly jump = output<string>();

  private _host = inject(ElementRef<HTMLElement>);
  private _$vtRef = viewChild<ElementRef<HTMLElement>>('vt');
  public readonly $vtOpen = signal(false);
  public readonly $vtLong = signal(false);
  public readonly TZ = TZ;
  public readonly P = D.P;
  public readonly kindIcon = fileKindIcon;
  public readonly describe = describe;

  public ngOnInit(): void {
    queueMicrotask(() => {
      const el = (this._host.nativeElement as HTMLElement).querySelector('.msg-row') as HTMLElement;
      if (el) {
        this.$rowRegistry()[this.$m().id] = el;
      }
    });
  }
  public ngOnDestroy(): void {
    const r = this.$rowRegistry(),
      id = this.$m().id,
      el = r[id];
    if (el && !el.isConnected) {
      delete r[id];
    }
  }
  public ngAfterViewChecked(): void {
    const el = this._$vtRef()?.nativeElement;
    if (el && !this.$vtOpen()) {
      const isLong = el.scrollHeight > el.clientHeight + 1;
      if (isLong !== this.$vtLong()) {
        queueMicrotask(() => this.$vtLong.set(isLong));
      }
    }
  }

  public readonly $sender = computed<any>(() => D.P[this.$m().sender]);
  public readonly $showSender = computed(() => this.$chat().type === 'group' && this.$m().dir === 'in');
  public readonly $hasText = computed(() => !!this.$m().text);
  public readonly $hasTerms = computed(() => !!(this.$cxTerms() && this.$cxTerms().length));
  public readonly $trLoading = computed(() => this.$transOn() && this.$hasText() && this.$trState() === 'loading');
  public readonly $trShown = computed(() => this.$transOn() && this.$hasText() && this.$trState() === 'done');
  public readonly $trDone = computed(() => this.$transOn() && this.$trState() === 'done');
  public readonly $txtDir = computed(() => (this.$m().text ? dirOf(this.$m().text) : 'rtl'));
  private _termHit = (s: string) => !!s && this.$cxTerms().some((w) => w && s.toLowerCase().includes(w.toLowerCase()));
  public readonly $vtN = computed(() => (this.$search() ? countMatches(this.$m().vtText, this.$search()) : 0));
  public readonly $vtHit = computed(() =>
    this.$search() ? this.$vtN() > 0 : this.$hasTerms() && this._termHit(this.$m().vtText),
  );
  public readonly $vtBase = computed(
    () => this.$matchBase() + (this.$search() ? countMatches(this.$m().text, this.$search()) : 0),
  );
  public readonly $fcBase = computed(() => this.$vtBase() + this.$vtN());
  public readonly $fcN = computed(() =>
    this.$search() ? countMatches(this.$m().fc ? this.$m().fc.text : '', this.$search()) : 0,
  );
  public readonly $fcHit = computed(() =>
    this.$search() ? this.$fcN() > 0 : this.$hasTerms() && this._termHit(this.$m().fc ? this.$m().fc.text : ''),
  );
  public readonly $fcPages = computed(() => {
    const m = this.$m(),
      search = this.$search();
    if (!m.fc || !this.$fcHit()) {
      return [];
    }
    const q = search.toLowerCase(),
      out: any[] = [];
    m.fc.pages.reduce((b: number, p: any) => {
      if (!search) {
        if (this._termHit(p.text)) {
          out.push({ ...p, key: p.n, base: b });
        }
        return b;
      }
      const pos = indexesOf(p.text.toLowerCase(), q);
      out.push(...fcWindows(p, pos, q.length, b));
      return b + pos.length;
    }, this.$fcBase());
    return out;
  });
  public readonly $stkHit = computed(() =>
    this.$search()
      ? countMatches(this.$m().stkText, this.$search()) > 0
      : this.$hasTerms() && this._termHit(this.$m().stkText),
  );
  public readonly $hasPhrase = computed(() => {
    const m = this.$m();
    return !!((m.loc && (phraseTr(m.loc.name) || phraseTr(m.loc.addr))) || (m.poll && phraseTr(m.poll.q)));
  });
  public readonly $vtShowTr = computed(
    () => this.$transOn() && !!this.$m().vt && this.$trState() === 'done' && !!this.$m().vtTr,
  );
  public readonly $vtLoad = computed(
    () => this.$transOn() && !!this.$m().vt && this.$trState() === 'loading' && !!this.$m().vtTr,
  );
  public readonly $vtMain = computed(() => (this.$vtShowTr() ? this.$m().vtTr : this.$m().vtText));
  public readonly $vtMainHit = computed(() => (this.$vtShowTr() ? false : this.$vtHit()));
  public readonly $nameTr = computed(() => {
    const m = this.$m();
    return this.$transOn() && m.attach && !(m.attach.kind === 'audio' && m.attach.voice) ? nameTr(m.attach.name) : null;
  });
  public readonly $bubbleCls = computed(() => {
    const m = this.$m();
    return (
      'bubble' +
      (this.$marked() ? ' marked' : '') +
      (this.$cxCur() ? ' cx-cur' : '') +
      (this.$ssMark() ? ' ss-' + this.$ssMark() : '') +
      (m.sticker ? ' sticker' : '') +
      (m.attach && this.$hasText() && CAP_KINDS.includes(m.attach.kind) ? ' cap' : '')
    );
  });
}
