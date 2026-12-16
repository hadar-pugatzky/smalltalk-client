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
  selector: 'app-top-bar',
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
  public readonly store = inject(AppStore);
  private _tour = inject(TourService);
  public readonly $showBrand = input(false, { alias: 'showBrand' });
  public readonly D = D;
  public readonly F = NL_FIELDS;

  public readonly $appRef = viewChild<ElementRef<HTMLElement>>('appRef');
  public readonly $dateRef = viewChild<ElementRef<HTMLElement>>('dateRef');
  public readonly $savedRef = viewChild<ElementRef<HTMLElement>>('savedRef');
  public readonly $linkRef = viewChild<ElementRef<HTMLElement>>('linkRef');
  private _$gsRef = viewChild<ElementRef<HTMLElement>>('gsRef');
  private _$gsIn = viewChild<ElementRef<HTMLInputElement>>('gsIn');
  private _$gsMir = viewChild<ElementRef<HTMLElement>>('gsMir');

  public readonly $dd = signal<Dd>(null);
  public readonly $gsFocus = signal(false);
  public readonly $kbd = signal(-1);
  public readonly $caret = signal(0);
  public readonly $capAct = signal(0);
  public readonly $capOff = signal(false);
  private _prevCaret = 0;

  public readonly $s = computed(() => this.store.$st());
  public readonly $gs = computed(() => this.$s().gsearch);
  public readonly $gsChats = computed(() => this.store.$searchChats() || this.store.$visibleChats());
  public readonly $curApp = computed<any>(() => D.appById[this.$s().appId]);
  public readonly $appTitle = computed(() => {
    const a = this.$curApp();
    return a?.multi ? a.ids.map((x: string) => D.appById[x].name).join(' · ') : a?.name;
  });
  public readonly $appLabel = computed(() => {
    const a = this.$curApp();
    return a?.multi ? a.ids.length + ' אפליקציות' : a?.name;
  });
  public readonly $rangeLbl = computed(() => {
    const r = this.$s().range,
      f = (x: string) => {
        const [y, m, d] = (x || '').split('-');
        return `${d}.${m}.${(y || '').slice(2)}`;
      };
    return `${f(r.from!)} – ${f(r.to!)}`;
  });

  /* ---- suggesters: #capsule → :field → :field:value → @person ---- */
  private _$inTok = computed(() => capRanges(this.$gs()).some((r) => this.$caret() > r.s && this.$caret() <= r.e));
  public readonly $capCtx = computed(() => (this._$inTok() ? null : capCtxAt(this.$gs(), this.$caret())));
  public readonly $fCtx = computed(() => (this.$capCtx() ? null : fieldCtxAt(this.$gs(), this.$caret())));
  public readonly $fOn = computed(() => this.$gsFocus() && !!this.$fCtx() && !this.$capOff());
  public readonly $fItems = computed(() => (this.$fOn() ? fieldSuggest(this.$fCtx()!.q) : []));
  public readonly $fIdx = computed(() => Math.min(this.$capAct(), Math.max(0, this.$fItems().length - 1)));
  public readonly $vCtx = computed(() =>
    this.$capCtx() || this.$fCtx() ? null : fieldValCtxAt(this.$gs(), this.$caret()),
  );
  public readonly $vItems = computed<any[]>(
    () =>
      (this.$gsFocus() &&
        this.$vCtx() &&
        !this.$capOff() &&
        fieldValues(this.$vCtx()!.fk, this.$gsChats(), this.$vCtx()!.q)) ||
      [],
  );
  public readonly $vOn = computed(() => {
    const v = this.$vItems();
    return v.length > 0 && !(v.length === 1 && v[0].v.replace(/\s+/g, '_') === this.$vCtx()!.q);
  });
  public readonly $vIdx = computed(() => Math.min(this.$capAct(), Math.max(0, this.$vItems().length - 1)));
  public readonly $atCtx = computed(() =>
    this.$capCtx() || this.$fCtx() || this.$vCtx() || this._$inTok() ? null : atCtxAt(this.$gs(), this.$caret()),
  );
  public readonly $atOn = computed(() => this.$gsFocus() && !!this.$atCtx() && !this.$capOff());
  public readonly $atAll = computed<any[]>(() => {
    if (!this.$atOn()) {
      return [];
    }
    const seen = new Set<string>();
    this.$gsChats().forEach((c) => c.days.forEach((d) => d.msgs.forEach((m) => seen.add(m.sender))));
    const q = this.$atCtx()!.q.replace(/_/g, ' ').trim().toLowerCase();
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
  public readonly atInf = new AtInfinite<any>(
    () => this.$atAll(),
    () => this.$atOn() + '|' + (this.$atCtx() ? this.$atCtx()!.q : ''),
  );
  public readonly $atView = computed(() => ({
    items: this.atInf.$items(),
    total: this.atInf.$total(),
    loading: this.atInf.$loading(),
    more: this.atInf.$more(),
    loadMore: () => this.atInf.loadMore(),
  }));
  public readonly $atIdx = computed(() => Math.min(this.$capAct(), Math.max(0, this.atInf.$items().length - 1)));
  public readonly $capOn = computed(() => this.$gsFocus() && !!this.$capCtx() && !this.$capOff());
  private _capSug = new CapSearch(
    () => (this.$capCtx() ? this.$capCtx()!.q : ''),
    () => this.$capOn(),
  );
  public readonly $capItems = computed(() =>
    this.$capOn() ? Caps.cached(this.$capCtx()!.q) || this._capSug.$st().items : [],
  );
  public readonly $capLoading = computed(() => this._capSug.$st().loading && !Caps.cached(this.$capCtx()?.q || ''));
  public readonly $capIdx = computed(() => Math.min(this.$capAct(), Math.max(0, this.$capItems().length - 1)));

  /* ---- results ---- */
  public readonly $parsed = computed(() => parseNL(this.$gs()));
  public readonly $results = computed<GsResult[]>(() => {
    if (!this.$gs().trim()) {
      return [];
    }
    const p = this.$parsed(),
      out: GsResult[] = [];
    this.$gsChats().forEach((c) =>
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
  public readonly $panelOn = computed(
    () =>
      !this.$capOn() &&
      !this.$atOn() &&
      !this.$vOn() &&
      !(this.$fOn() && this.$fItems().length) &&
      this.$gsFocus() &&
      !!this.$gs().trim(),
  );

  private _selH = () => {
    const el = this._$gsIn()?.nativeElement;
    if (el && document.activeElement === el) {
      this.snapSel(el);
    }
  };
  constructor() {
    effect(() => {
      if (this.$s().cxOpen && this.$dd() === 'saved') {
        this.$dd.set(null);
      }
    });
    effect(() => {
      this.$capAct();
      queueMicrotask(() =>
        document.querySelectorAll('.capsug-it.on').forEach((el) => {
          const box = el.closest('.scroll');
          if (!box) {
            return;
          }
          const b = box.getBoundingClientRect(),
            r = el.getBoundingClientRect();
          if (r.top < b.top) {
            box.scrollTop -= b.top - r.top;
          } else if (r.bottom > b.bottom) {
            box.scrollTop += r.bottom - b.bottom;
          }
        }),
      );
    });
    document.addEventListener('selectionchange', this._selH);
  }
  public ngOnDestroy(): void {
    document.removeEventListener('selectionchange', this._selH);
  }

  @HostListener('window:mousedown', ['$event']) public down(e: MouseEvent): void {
    if (this.$gsFocus() && this._$gsRef() && !this._$gsRef()!.nativeElement.contains(e.target as Node)) {
      this.$gsFocus.set(false);
      this.$kbd.set(-1);
    }
  }

  public toggleDd(d: Dd): void {
    this.$dd.set(this.$dd() === d ? null : d);
  }
  public syncMirror = () => {
    const m = this._$gsMir()?.nativeElement,
      i = this._$gsIn()?.nativeElement;
    if (m && i) {
      m.scrollLeft = i.scrollLeft;
    }
  };
  private _setGs(v: string): void {
    this.store.dispatch({ type: 'SET', gsearch: v });
  }
  private _placeCaret(pos: number, focus = true): void {
    this.$caret.set(pos);
    this.$capAct.set(0);
    this.$kbd.set(-1);
    requestAnimationFrame(() => {
      const el = this._$gsIn()?.nativeElement;
      if (el) {
        if (focus) {
          el.focus();
        }
        el.setSelectionRange(pos, pos);
        this.syncMirror();
      }
    });
  }
  public snapSel(el: HTMLInputElement): void {
    const a0 = el.selectionStart || 0,
      b0 = el.selectionEnd || 0;
    const [a, b] = capSnapSel(el.value, a0, b0, this._prevCaret);
    if (a !== a0 || b !== b0) {
      el.setSelectionRange(a, b);
    }
    this._prevCaret = b;
    this.$caret.set(b);
  }
  public trackCaret(e: Event): void {
    this.$caret.set((e.target as HTMLInputElement).selectionStart || 0);
  }
  private _insertTok(ctx: { start: number; end: number }, tok: string): void {
    const s = this.$gs(),
      tail = s.slice(ctx.end);
    this._setGs(s.slice(0, ctx.start) + tok + (tail.startsWith(' ') ? '' : ' ') + tail);
    this._placeCaret(ctx.start + tok.length + 1);
  }
  public pickField(f: string): void {
    const c = this.$fCtx()!,
      s = this.$gs(),
      tok = ':' + NL_FIELDS[f].tok + ':';
    this._setGs(s.slice(0, c.start) + tok + s.slice(c.end).replace(/^:/, ''));
    this._placeCaret(c.start + tok.length);
  }
  public pickVal(o: any): void {
    this._insertTok(this.$vCtx()!, (o.tokV || o.v).replace(/[⁦-⁩]/g, '').trim().replace(/\s+/g, '_'));
  }
  public pickAt(p: any): void {
    this._insertTok(this.$atCtx()!, '@' + stPersonTok(p));
  }
  public pickCap(c: any): void {
    this._insertTok(this.$capCtx()!, '#' + Caps.tokenName(c));
  }

  public onFocus(e: Event): void {
    this.$gsFocus.set(true);
    this.$kbd.set(-1);
    this.trackCaret(e);
  }
  public onInput(e: Event): void {
    const el = e.target as HTMLInputElement,
      prev = this.$gs(),
      g = capGuardEdit(prev, el.value);
    this._setGs(g.v);
    this.$kbd.set(-1);
    this.$capAct.set(0);
    this.$capOff.set(false);
    if (g.caret != null) {
      const c = g.caret;
      if (g.v === prev) {
        el.value = g.v;
      }
      this._prevCaret = c;
      this.$caret.set(c);
      requestAnimationFrame(() => {
        el.setSelectionRange(c, c);
        this.syncMirror();
      });
    } else {
      this.trackCaret(e);
      requestAnimationFrame(this.syncMirror);
    }
  }
  public onKeyUp(e: KeyboardEvent): void {
    if (!['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) {
      this.trackCaret(e);
    }
  }
  private _capDel(e: KeyboardEvent): boolean {
    const el = e.target as HTMLInputElement,
      a = el.selectionStart,
      b = el.selectionEnd;
    if (a !== b) {
      return false;
    }
    const r = capRanges(el.value).find((r) => (e.key === 'Backspace' ? a === r.e : a === r.s));
    if (!r) {
      return false;
    }
    e.preventDefault();
    const v = el.value;
    /* also remove one space next to the token: the one after it, else the one before it */
    const isSpaceAfter = v[r.e] === ' ';
    const t = isSpaceAfter ? r.e + 1 : r.e;
    const s = !isSpaceAfter && r.s > 0 && v[r.s - 1] === ' ' ? r.s - 1 : r.s;
    this._setGs(v.slice(0, s) + v.slice(t));
    this._prevCaret = s;
    this.$caret.set(s);
    this.$kbd.set(-1);
    requestAnimationFrame(() => {
      el.setSelectionRange(s, s);
      this.syncMirror();
    });
    return true;
  }
  private _cyc(n: number, down: boolean) {
    this.$capAct.update((a) => (down ? (a + 1) % n : a <= 0 ? n - 1 : a - 1));
  }
  private _clamp(n: number, down: boolean) {
    this.$capAct.update((a) => (down ? Math.min(a + 1, n - 1) : Math.max(a - 1, 0)));
  }
  public onKeyDown(e: KeyboardEvent): void {
    const k = e.key,
      isUd = k === 'ArrowDown' || k === 'ArrowUp',
      isPick = k === 'Enter' || k === 'Tab',
      isEsc = k === 'Escape',
      isDn = k === 'ArrowDown';
    const off = () => {
      e.preventDefault();
      e.stopPropagation();
      this.$capOff.set(true);
    };
    if ((k === 'Backspace' || k === 'Delete') && this._capDel(e)) {
      return;
    }
    if (k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const el = e.target as HTMLInputElement,
        a = el.selectionStart!;
      if (a === el.selectionEnd) {
        const r = capRanges(el.value).find((r) => a === r.e || a === r.s);
        if (r) {
          e.preventDefault();
          const ins = a === r.e ? ' ' + k : k + ' ',
            pos = a === r.e ? a + 2 : a + 1;
          this._setGs(el.value.slice(0, a) + ins + el.value.slice(a));
          this._prevCaret = pos;
          this.$caret.set(pos);
          this.$kbd.set(-1);
          this.$capOff.set(false);
          requestAnimationFrame(() => {
            el.setSelectionRange(pos, pos);
            this.syncMirror();
          });
          return;
        }
      }
    }
    const fI = this.$fItems(),
      vI = this.$vItems(),
      aI = this.atInf.$items(),
      cI = this.$capItems();
    if (this.$fOn() && fI.length && isUd) {
      e.preventDefault();
      this._cyc(fI.length, isDn);
    } else if (this.$fOn() && fI.length && isPick) {
      e.preventDefault();
      this.pickField(fI[this.$fIdx()]);
    } else if (this.$fOn() && isEsc) {
      off();
    } else if (this.$vOn() && isUd) {
      e.preventDefault();
      this._cyc(vI.length, isDn);
    } else if (this.$vOn() && isPick) {
      e.preventDefault();
      this.pickVal(vI[this.$vIdx()]);
    } else if (this.$vOn() && isEsc) {
      off();
    } else if (this.$atOn() && aI.length && isUd) {
      e.preventDefault();
      if (isDn && this.$atIdx() === aI.length - 1 && this.atInf.$more()) {
        this.atInf.loadMore();
        return;
      }
      this._clamp(aI.length, isDn);
    } else if (this.$atOn() && aI.length && isPick) {
      e.preventDefault();
      this.pickAt(aI[this.$atIdx()]);
    } else if (this.$atOn() && isEsc) {
      off();
    } else if (this.$capOn() && cI.length && isUd) {
      e.preventDefault();
      this._clamp(cI.length, isDn);
    } else if (this.$capOn() && cI.length && isPick) {
      e.preventDefault();
      this.pickCap(cI[this.$capIdx()]);
    } else if (this.$capOn() && isEsc) {
      off();
    } else if (isUd && this.$results().length && this.$s().appId !== 'none') {
      e.preventDefault();
      this.$gsFocus.set(true);
      const n = this.$results().length;
      this.$kbd.update((x) => (isDn ? Math.min(x + 1, n - 1) : Math.max(x - 1, 0)));
    } else if (k === 'Enter') {
      e.preventDefault();
      const r = this.$results()[this.$kbd()];
      if (this.$gsFocus() && this.$kbd() >= 0 && r) {
        this.pickResult(r);
        this.$kbd.set(-1);
        (e.target as HTMLElement).blur();
      } else if (this.$gs().trim()) {
        this.store.dispatch({ type: 'RUN_TEXT', text: this.$gs() });
        this.$gsFocus.set(false);
        (e.target as HTMLElement).blur();
      }
    } else if (isEsc) {
      this.$gsFocus.set(false);
      this.$kbd.set(-1);
      (e.target as HTMLElement).blur();
    }
  }
  public pickResult(r: GsResult): void {
    const p = this.$parsed();
    // in-chat search is literal text: a structured query opens the message through the complex search instead
    if (p.has || (p.caps && p.caps.length)) {
      this.store.dispatch({ type: 'OPEN_CX_MESSAGE', chatId: r.chat.id, msgId: r.msg.id, text: this.$gs() });
      this.$gsFocus.set(false);
      return;
    }
    this.store.dispatch({
      type: 'OPEN_MESSAGE',
      chatId: r.chat.id,
      msgId: r.msg.id,
      query: this.$gs(),
      fromGlobal: true,
    });
    this.$gsFocus.set(false);
  }
  public savedClick(): void {
    if (this.$dd() !== 'saved' && this.$s().cxOpen) {
      this.store.dispatch({ type: 'CLOSE_CX' });
    }
    this.toggleDd('saved');
  }
  public cxClick(): void {
    this.$dd.set(null);
    this.store.dispatch({ type: this.$s().cxOpen ? 'CLOSE_CX' : 'OPEN_CX' });
  }
  public tourHub(e: MouseEvent): void {
    this._tour.hub(e.currentTarget as HTMLElement);
  }
  public capParts = (t: string) => t.split('_');
  public unq = (q: string) => (q || '').replace(/_/g, ' ');
  public hay = stHay;
}
