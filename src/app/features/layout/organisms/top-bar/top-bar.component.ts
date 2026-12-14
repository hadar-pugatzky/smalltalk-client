import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { D } from '@core/data/corpus.db';
import { Caps } from '@core/domain/capsules.util';
import { atCtxAt, capCtxAt, capGuardEdit, capRanges, capSnapSel } from '@core/domain/capsule-text.util';
import { stHay, stMatchText } from '@core/domain/file-content.util';
import {
  fieldCtxAt,
  fieldSuggest,
  fieldValCtxAt,
  fieldValues,
  nlMatchMsg,
  parseNL,
  stPersonTok,
} from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { TourService } from '@core/services/tour.service';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { AppPickerComponent } from '@shared/molecules/app-picker/app-picker.component';
import { DatePickerComponent } from '@features/layout/molecules/date-picker/date-picker.component';
import { LinkPanelComponent } from '@features/layout/molecules/link-panel/link-panel.component';
import { SavedMenuComponent } from '@features/layout/molecules/saved-menu/saved-menu.component';
import { CapMarkComponent } from '@shared/molecules/capsules/cap-mark.component';
import { CapSearch } from '@shared/molecules/capsules/capsules.util';
import { CapSuggestComponent } from '@shared/molecules/capsules/cap-suggest.component';
import { AtInfinite, AtVListComponent } from '@shared/molecules/virtual-list/virtual-list.component';
import { GlobalSearchPanelComponent } from './global-search-panel.component';
import { NL_FIELDS } from '@core/consts/query.consts';
import { GsResult, Dd } from '@features/layout/types/top-bar.types';

/** Organism · top bar: app scope, date range, natural-language global search (with #capsule / @person / :field: suggesters), saved searches, share link. */
@Component({
  selector: 'st-top-bar',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    AppStackComponent,
    AppPickerComponent,
    DatePickerComponent,
    LinkPanelComponent,
    SavedMenuComponent,
    CapSuggestComponent,
    CapMarkComponent,
    AtVListComponent,
    GlobalSearchPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './top-bar.component.scss',
  templateUrl: './top-bar.component.html',
})
export class TopBarComponent implements OnDestroy {
  readonly store = inject(AppStore);
  private tour = inject(TourService);
  readonly showBrand = input(false);
  readonly D = D;
  readonly F = NL_FIELDS;

  readonly appRef = viewChild<ElementRef<HTMLElement>>('appRef');
  readonly dateRef = viewChild<ElementRef<HTMLElement>>('dateRef');
  readonly savedRef = viewChild<ElementRef<HTMLElement>>('savedRef');
  readonly linkRef = viewChild<ElementRef<HTMLElement>>('linkRef');
  private gsRef = viewChild<ElementRef<HTMLElement>>('gsRef');
  private gsIn = viewChild<ElementRef<HTMLInputElement>>('gsIn');
  private gsMir = viewChild<ElementRef<HTMLElement>>('gsMir');

  readonly dd = signal<Dd>(null);
  readonly gsFocus = signal(false);
  readonly kbd = signal(-1);
  readonly caret = signal(0);
  readonly capAct = signal(0);
  readonly capOff = signal(false);
  private prevCaret = 0;

  readonly s = computed(() => this.store.st());
  readonly gs = computed(() => this.s().gsearch);
  readonly gsChats = computed(() => this.store.searchChats() || this.store.visibleChats());
  readonly curApp = computed<any>(() => D.appById[this.s().appId]);
  readonly appTitle = computed(() => {
    const a = this.curApp();
    return a?.multi ? a.ids.map((x: string) => D.appById[x].name).join(' · ') : a?.name;
  });
  readonly appLabel = computed(() => {
    const a = this.curApp();
    return a?.multi ? a.ids.length + ' אפליקציות' : a?.name;
  });
  readonly rangeLbl = computed(() => {
    const r = this.s().range,
      f = (x: string) => {
        const [y, m, d] = (x || '').split('-');
        return `${d}.${m}.${(y || '').slice(2)}`;
      };
    return `${f(r.from!)} – ${f(r.to!)}`;
  });

  /* ---- suggesters: #capsule → :field → :field:value → @person ---- */
  private inTok = computed(() => capRanges(this.gs()).some((r) => this.caret() > r.s && this.caret() <= r.e));
  readonly capCtx = computed(() => (this.inTok() ? null : capCtxAt(this.gs(), this.caret())));
  readonly fCtx = computed(() => (this.capCtx() ? null : fieldCtxAt(this.gs(), this.caret())));
  readonly fOn = computed(() => this.gsFocus() && !!this.fCtx() && !this.capOff());
  readonly fItems = computed(() => (this.fOn() ? fieldSuggest(this.fCtx()!.q) : []));
  readonly fIdx = computed(() => Math.min(this.capAct(), Math.max(0, this.fItems().length - 1)));
  readonly vCtx = computed(() => (this.capCtx() || this.fCtx() ? null : fieldValCtxAt(this.gs(), this.caret())));
  readonly vItems = computed<any[]>(
    () =>
      (this.gsFocus() &&
        this.vCtx() &&
        !this.capOff() &&
        fieldValues(this.vCtx()!.fk, this.gsChats(), this.vCtx()!.q)) ||
      [],
  );
  readonly vOn = computed(() => {
    const v = this.vItems();
    return v.length > 0 && !(v.length === 1 && v[0].v.replace(/\s+/g, '_') === this.vCtx()!.q);
  });
  readonly vIdx = computed(() => Math.min(this.capAct(), Math.max(0, this.vItems().length - 1)));
  readonly atCtx = computed(() =>
    this.capCtx() || this.fCtx() || this.vCtx() || this.inTok() ? null : atCtxAt(this.gs(), this.caret()),
  );
  readonly atOn = computed(() => this.gsFocus() && !!this.atCtx() && !this.capOff());
  readonly atAll = computed<any[]>(() => {
    if (!this.atOn()) return [];
    const seen = new Set<string>();
    this.gsChats().forEach((c) => c.days.forEach((d) => d.msgs.forEach((m) => seen.add(m.sender))));
    const q = this.atCtx()!.q.replace(/_/g, ' ').trim().toLowerCase();
    return [...seen]
      .map((id) => D.P[id])
      .filter(
        (p: any) =>
          p &&
          (!q ||
            p.name.toLowerCase().includes(q) ||
            (p.phone || '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '\u0000')),
      )
      .sort(
        (a: any, b: any) =>
          a.name.toLowerCase().indexOf(q) - b.name.toLowerCase().indexOf(q) || a.name.localeCompare(b.name, 'he'),
      );
  });
  readonly atInf = new AtInfinite<any>(
    () => this.atAll(),
    () => this.atOn() + '|' + (this.atCtx() ? this.atCtx()!.q : ''),
  );
  readonly atView = computed(() => ({
    items: this.atInf.items(),
    total: this.atInf.total(),
    loading: this.atInf.loading(),
    more: this.atInf.more(),
    loadMore: () => this.atInf.loadMore(),
  }));
  readonly atIdx = computed(() => Math.min(this.capAct(), Math.max(0, this.atInf.items().length - 1)));
  readonly capOn = computed(() => this.gsFocus() && !!this.capCtx() && !this.capOff());
  private capSug = new CapSearch(
    () => (this.capCtx() ? this.capCtx()!.q : ''),
    () => this.capOn(),
  );
  readonly capItems = computed(() => (this.capOn() ? Caps.cached(this.capCtx()!.q) || this.capSug.st().items : []));
  readonly capLoading = computed(() => this.capSug.st().loading && !Caps.cached(this.capCtx()?.q || ''));
  readonly capIdx = computed(() => Math.min(this.capAct(), Math.max(0, this.capItems().length - 1)));

  /* ---- results ---- */
  readonly parsed = computed(() => parseNL(this.gs()));
  readonly results = computed<GsResult[]>(() => {
    if (!this.gs().trim()) return [];
    const p = this.parsed(),
      out: GsResult[] = [];
    this.gsChats().forEach((c) =>
      c.days.forEach((d) =>
        d.msgs.forEach((m) => {
          if (nlMatchMsg(m, p, c)) {
            const mt = stMatchText(m, p.pos, p.srcs);
            out.push({ chat: c, msg: m, day: d, sender: D.P[m.sender], text: mt.text, src: mt.src });
          }
        }),
      ),
    );
    return out;
  });
  readonly panelOn = computed(
    () =>
      !this.capOn() &&
      !this.atOn() &&
      !this.vOn() &&
      !(this.fOn() && this.fItems().length) &&
      this.gsFocus() &&
      !!this.gs().trim(),
  );

  private selH = () => {
    const el = this.gsIn()?.nativeElement;
    if (el && document.activeElement === el) this.snapSel(el);
  };
  constructor() {
    effect(() => {
      if (this.s().cxOpen && this.dd() === 'saved') this.dd.set(null);
    });
    effect(() => {
      this.capAct();
      queueMicrotask(() =>
        document.querySelectorAll('.capsug-it.on').forEach((el) => {
          const box = el.closest('.scroll');
          if (!box) return;
          const b = box.getBoundingClientRect(),
            r = el.getBoundingClientRect();
          if (r.top < b.top) box.scrollTop -= b.top - r.top;
          else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
        }),
      );
    });
    document.addEventListener('selectionchange', this.selH);
  }
  ngOnDestroy(): void {
    document.removeEventListener('selectionchange', this.selH);
  }

  @HostListener('window:mousedown', ['$event']) down(e: MouseEvent): void {
    if (this.gsFocus() && this.gsRef() && !this.gsRef()!.nativeElement.contains(e.target as Node)) {
      this.gsFocus.set(false);
      this.kbd.set(-1);
    }
  }

  toggleDd(d: Dd): void {
    this.dd.set(this.dd() === d ? null : d);
  }
  syncMirror = () => {
    const m = this.gsMir()?.nativeElement,
      i = this.gsIn()?.nativeElement;
    if (m && i) m.scrollLeft = i.scrollLeft;
  };
  private setGs(v: string): void {
    this.store.dispatch({ type: 'SET', gsearch: v });
  }
  private placeCaret(pos: number, focus = true): void {
    this.caret.set(pos);
    this.capAct.set(0);
    this.kbd.set(-1);
    requestAnimationFrame(() => {
      const el = this.gsIn()?.nativeElement;
      if (el) {
        if (focus) el.focus();
        el.setSelectionRange(pos, pos);
        this.syncMirror();
      }
    });
  }
  snapSel(el: HTMLInputElement): void {
    const a0 = el.selectionStart || 0,
      b0 = el.selectionEnd || 0;
    const [a, b] = capSnapSel(el.value, a0, b0, this.prevCaret);
    if (a !== a0 || b !== b0) el.setSelectionRange(a, b);
    this.prevCaret = b;
    this.caret.set(b);
  }
  trackCaret(e: Event): void {
    this.caret.set((e.target as HTMLInputElement).selectionStart || 0);
  }
  private insertTok(ctx: { start: number; end: number }, tok: string): void {
    const s = this.gs(),
      tail = s.slice(ctx.end);
    this.setGs(s.slice(0, ctx.start) + tok + (tail.startsWith(' ') ? '' : ' ') + tail);
    this.placeCaret(ctx.start + tok.length + 1);
  }
  pickField(f: string): void {
    const c = this.fCtx()!,
      s = this.gs(),
      tok = ':' + NL_FIELDS[f].tok + ':';
    this.setGs(s.slice(0, c.start) + tok + s.slice(c.end).replace(/^:/, ''));
    this.placeCaret(c.start + tok.length);
  }
  pickVal(o: any): void {
    this.insertTok(this.vCtx()!, (o.tokV || o.v).replace(/[⁦-⁩]/g, '').trim().replace(/\s+/g, '_'));
  }
  pickAt(p: any): void {
    this.insertTok(this.atCtx()!, '@' + stPersonTok(p));
  }
  pickCap(c: any): void {
    this.insertTok(this.capCtx()!, '#' + Caps.tokenName(c));
  }

  onFocus(e: Event): void {
    this.gsFocus.set(true);
    this.kbd.set(-1);
    this.trackCaret(e);
  }
  onInput(e: Event): void {
    const el = e.target as HTMLInputElement,
      prev = this.gs(),
      g = capGuardEdit(prev, el.value);
    this.setGs(g.v);
    this.kbd.set(-1);
    this.capAct.set(0);
    this.capOff.set(false);
    if (g.caret != null) {
      const c = g.caret;
      if (g.v === prev) el.value = g.v;
      this.prevCaret = c;
      this.caret.set(c);
      requestAnimationFrame(() => {
        el.setSelectionRange(c, c);
        this.syncMirror();
      });
    } else {
      this.trackCaret(e);
      requestAnimationFrame(this.syncMirror);
    }
  }
  onKeyUp(e: KeyboardEvent): void {
    if (!['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) this.trackCaret(e);
  }
  private capDel(e: KeyboardEvent): boolean {
    const el = e.target as HTMLInputElement,
      a = el.selectionStart,
      b = el.selectionEnd;
    if (a !== b) return false;
    const r = capRanges(el.value).find((r) => (e.key === 'Backspace' ? a === r.e : a === r.s));
    if (!r) return false;
    e.preventDefault();
    const v = el.value;
    let s = r.s,
      t = r.e;
    if (v[t] === ' ') t++;
    else if (s > 0 && v[s - 1] === ' ') s--;
    this.setGs(v.slice(0, s) + v.slice(t));
    this.prevCaret = s;
    this.caret.set(s);
    this.kbd.set(-1);
    requestAnimationFrame(() => {
      el.setSelectionRange(s, s);
      this.syncMirror();
    });
    return true;
  }
  private cyc(n: number, down: boolean) {
    this.capAct.update((a) => (down ? (a + 1) % n : a <= 0 ? n - 1 : a - 1));
  }
  private clamp(n: number, down: boolean) {
    this.capAct.update((a) => (down ? Math.min(a + 1, n - 1) : Math.max(a - 1, 0)));
  }
  onKeyDown(e: KeyboardEvent): void {
    const k = e.key,
      ud = k === 'ArrowDown' || k === 'ArrowUp',
      pick = k === 'Enter' || k === 'Tab',
      esc = k === 'Escape',
      dn = k === 'ArrowDown';
    const off = () => {
      e.preventDefault();
      e.stopPropagation();
      this.capOff.set(true);
    };
    if ((k === 'Backspace' || k === 'Delete') && this.capDel(e)) return;
    if (k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const el = e.target as HTMLInputElement,
        a = el.selectionStart!;
      if (a === el.selectionEnd) {
        const r = capRanges(el.value).find((r) => a === r.e || a === r.s);
        if (r) {
          e.preventDefault();
          const ins = a === r.e ? ' ' + k : k + ' ',
            pos = a === r.e ? a + 2 : a + 1;
          this.setGs(el.value.slice(0, a) + ins + el.value.slice(a));
          this.prevCaret = pos;
          this.caret.set(pos);
          this.kbd.set(-1);
          this.capOff.set(false);
          requestAnimationFrame(() => {
            el.setSelectionRange(pos, pos);
            this.syncMirror();
          });
          return;
        }
      }
    }
    const fI = this.fItems(),
      vI = this.vItems(),
      aI = this.atInf.items(),
      cI = this.capItems();
    if (this.fOn() && fI.length && ud) {
      e.preventDefault();
      this.cyc(fI.length, dn);
    } else if (this.fOn() && fI.length && pick) {
      e.preventDefault();
      this.pickField(fI[this.fIdx()]);
    } else if (this.fOn() && esc) off();
    else if (this.vOn() && ud) {
      e.preventDefault();
      this.cyc(vI.length, dn);
    } else if (this.vOn() && pick) {
      e.preventDefault();
      this.pickVal(vI[this.vIdx()]);
    } else if (this.vOn() && esc) off();
    else if (this.atOn() && aI.length && ud) {
      e.preventDefault();
      if (dn && this.atIdx() === aI.length - 1 && this.atInf.more()) {
        this.atInf.loadMore();
        return;
      }
      this.clamp(aI.length, dn);
    } else if (this.atOn() && aI.length && pick) {
      e.preventDefault();
      this.pickAt(aI[this.atIdx()]);
    } else if (this.atOn() && esc) off();
    else if (this.capOn() && cI.length && ud) {
      e.preventDefault();
      this.clamp(cI.length, dn);
    } else if (this.capOn() && cI.length && pick) {
      e.preventDefault();
      this.pickCap(cI[this.capIdx()]);
    } else if (this.capOn() && esc) off();
    else if (ud && this.results().length && this.s().appId !== 'none') {
      e.preventDefault();
      this.gsFocus.set(true);
      const n = this.results().length;
      this.kbd.update((x) => (dn ? Math.min(x + 1, n - 1) : Math.max(x - 1, 0)));
    } else if (k === 'Enter') {
      e.preventDefault();
      const r = this.results()[this.kbd()];
      if (this.gsFocus() && this.kbd() >= 0 && r) {
        this.pickResult(r);
        this.kbd.set(-1);
        (e.target as HTMLElement).blur();
      } else if (this.gs().trim()) {
        this.store.dispatch({ type: 'RUN_TEXT', text: this.gs() });
        this.gsFocus.set(false);
        (e.target as HTMLElement).blur();
      }
    } else if (esc) {
      this.gsFocus.set(false);
      this.kbd.set(-1);
      (e.target as HTMLElement).blur();
    }
  }
  pickResult(r: GsResult): void {
    const p = this.parsed();
    // in-chat search is literal text: a structured query opens the message through the complex search instead
    if (p.has || (p.caps && p.caps.length)) {
      this.store.dispatch({ type: 'OPEN_CX_MESSAGE', chatId: r.chat.id, msgId: r.msg.id, text: this.gs() });
      this.gsFocus.set(false);
      return;
    }
    this.store.dispatch({
      type: 'OPEN_MESSAGE',
      chatId: r.chat.id,
      msgId: r.msg.id,
      query: this.gs(),
      fromGlobal: true,
    });
    this.gsFocus.set(false);
  }
  savedClick(): void {
    if (this.dd() !== 'saved' && this.s().cxOpen) this.store.dispatch({ type: 'CLOSE_CX' });
    this.toggleDd('saved');
  }
  cxClick(): void {
    this.dd.set(null);
    this.store.dispatch({ type: this.s().cxOpen ? 'CLOSE_CX' : 'OPEN_CX' });
  }
  tourHub(e: MouseEvent): void {
    this.tour.hub(e.currentTarget as HTMLElement);
  }
  capParts = (t: string) => t.split('_');
  unq = (q: string) => (q || '').replace(/_/g, ' ');
  hay = stHay;
}
