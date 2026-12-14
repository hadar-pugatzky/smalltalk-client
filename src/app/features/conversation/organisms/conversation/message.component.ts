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
import { AttachmentComponent } from '@shared/molecules/attachment/attachment.components';
import { MsgExtrasComponent } from '@features/conversation/molecules/msg-extras/msg-extras.component';
import { Chat } from '@core/types/corpus.types';
import { CAP_KINDS } from '@features/conversation/consts/message.consts';

/** Organism part · one message bubble: sender, quote, text / translation, attachments, transcript, in-file matches, ticks */
@Component({
  selector: 'st-message',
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
  styles: [':host{display:contents}'],
  templateUrl: './message.component.html',
})
export class MessageComponent implements OnInit, OnDestroy, AfterViewChecked {
  readonly m = input.required<any>();
  readonly chat = input.required<Chat>();
  readonly search = input('');
  readonly curMatch = input(-1);
  readonly matchBase = input(0);
  readonly cxTerms = input<string[]>([]);
  readonly cxCur = input(false);
  readonly ssMark = input<string | null>(null);
  readonly transOn = input(false);
  readonly trState = input<'idle' | 'loading' | 'done'>('idle');
  readonly marked = input(false);
  /** registry of rendered rows (conversation uses it for scrolling / visibility scans) */
  readonly rowRegistry = input<Record<string, HTMLElement>>({});
  readonly ctx = output<MouseEvent>();
  readonly openAtt = output<any>();
  readonly request = output<any>();
  readonly jump = output<string>();

  private host = inject(ElementRef<HTMLElement>);
  private vtRef = viewChild<ElementRef<HTMLElement>>('vt');
  readonly vtOpen = signal(false);
  readonly vtLong = signal(false);
  readonly TZ = TZ;
  readonly P = D.P;
  readonly kindIcon = fileKindIcon;
  readonly describe = describe;

  ngOnInit(): void {
    queueMicrotask(() => {
      const el = (this.host.nativeElement as HTMLElement).querySelector('.msg-row') as HTMLElement;
      if (el) this.rowRegistry()[this.m().id] = el;
    });
  }
  ngOnDestroy(): void {
    const r = this.rowRegistry(),
      id = this.m().id,
      el = r[id];
    if (el && !el.isConnected) delete r[id];
  }
  ngAfterViewChecked(): void {
    const el = this.vtRef()?.nativeElement;
    if (el && !this.vtOpen()) {
      const long = el.scrollHeight > el.clientHeight + 1;
      if (long !== this.vtLong()) queueMicrotask(() => this.vtLong.set(long));
    }
  }

  readonly sender = computed<any>(() => D.P[this.m().sender]);
  readonly showSender = computed(() => this.chat().type === 'group' && this.m().dir === 'in');
  readonly hasText = computed(() => !!this.m().text);
  readonly hasTerms = computed(() => !!(this.cxTerms() && this.cxTerms().length));
  readonly trLoading = computed(() => this.transOn() && this.hasText() && this.trState() === 'loading');
  readonly trShown = computed(() => this.transOn() && this.hasText() && this.trState() === 'done');
  readonly trDone = computed(() => this.transOn() && this.trState() === 'done');
  readonly txtDir = computed(() => (this.m().text ? dirOf(this.m().text) : 'rtl'));
  private termHit = (s: string) => !!s && this.cxTerms().some((w) => w && s.toLowerCase().includes(w.toLowerCase()));
  readonly vtN = computed(() => (this.search() ? countMatches(this.m().vtText, this.search()) : 0));
  readonly vtHit = computed(() => (this.search() ? this.vtN() > 0 : this.hasTerms() && this.termHit(this.m().vtText)));
  readonly vtBase = computed(() => this.matchBase() + (this.search() ? countMatches(this.m().text, this.search()) : 0));
  readonly fcBase = computed(() => this.vtBase() + this.vtN());
  readonly fcN = computed(() => (this.search() ? countMatches(this.m().fc ? this.m().fc.text : '', this.search()) : 0));
  readonly fcHit = computed(() =>
    this.search() ? this.fcN() > 0 : this.hasTerms() && this.termHit(this.m().fc ? this.m().fc.text : ''),
  );
  readonly fcPages = computed(() => {
    const m = this.m(),
      search = this.search();
    if (!m.fc || !this.fcHit()) return [];
    let b = this.fcBase();
    const q = search.toLowerCase(),
      out: any[] = [];
    m.fc.pages.forEach((p: any) => {
      if (!search) {
        if (this.termHit(p.text)) out.push({ ...p, key: p.n, base: b });
        return;
      }
      const lo = p.text.toLowerCase(),
        pos: number[] = [];
      let i = 0;
      while ((i = lo.indexOf(q, i)) !== -1) {
        pos.push(i);
        i += q.length;
      }
      let k = 0;
      while (k < pos.length) {
        let st = Math.max(0, pos[k] - 45);
        if (st > 0) {
          const sp = p.text.indexOf(' ', st);
          if (sp !== -1 && sp < pos[k]) st = sp + 1;
        }
        let en = Math.min(p.text.length, pos[k] + q.length + 70),
          j = k + 1;
        while (j < pos.length && pos[j] - (pos[j - 1] + q.length) <= 30 && pos[j] + q.length <= en) j++;
        if (en < p.text.length) {
          const sp = p.text.lastIndexOf(' ', en);
          if (sp > pos[j - 1] + q.length) en = sp;
        }
        out.push({
          n: p.n,
          key: p.n + '-' + k,
          base: b + k,
          text: (st > 0 ? '… ' : '') + p.text.slice(st, en) + (en < p.text.length ? ' …' : ''),
        });
        k = j;
      }
      b += pos.length;
    });
    return out;
  });
  readonly stkHit = computed(() =>
    this.search()
      ? countMatches(this.m().stkText, this.search()) > 0
      : this.hasTerms() && this.termHit(this.m().stkText),
  );
  readonly hasPhrase = computed(() => {
    const m = this.m();
    return !!((m.loc && (phraseTr(m.loc.name) || phraseTr(m.loc.addr))) || (m.poll && phraseTr(m.poll.q)));
  });
  readonly vtShowTr = computed(() => this.transOn() && !!this.m().vt && this.trState() === 'done' && !!this.m().vtTr);
  readonly vtLoad = computed(() => this.transOn() && !!this.m().vt && this.trState() === 'loading' && !!this.m().vtTr);
  readonly vtMain = computed(() => (this.vtShowTr() ? this.m().vtTr : this.m().vtText));
  readonly vtMainHit = computed(() => (this.vtShowTr() ? false : this.vtHit()));
  readonly nameTr = computed(() => {
    const m = this.m();
    return this.transOn() && m.attach && !(m.attach.kind === 'audio' && m.attach.voice) ? nameTr(m.attach.name) : null;
  });
  readonly bubbleCls = computed(() => {
    const m = this.m();
    return (
      'bubble' +
      (this.marked() ? ' marked' : '') +
      (this.cxCur() ? ' cx-cur' : '') +
      (this.ssMark() ? ' ss-' + this.ssMark() : '') +
      (m.sticker ? ' sticker' : '') +
      (m.attach && this.hasText() && CAP_KINDS.includes(m.attach.kind) ? ' cap' : '')
    );
  });
}
