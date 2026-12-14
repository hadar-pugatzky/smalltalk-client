import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Caps } from '@core/domain/capsules.util';
import { capMarkParts } from '@core/domain/capsule-text.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { AtInfinite, AtVListComponent } from '../virtual-list/virtual-list.component';
import { Capsule } from '@core/domain/capsules.types';
import { AtInfView } from '../virtual-list/virtual-list.types';

/** async capsule-name search (cached) — prototype useCapSearch */
export class CapSearch {
  readonly st = signal<{ q: string | null; items: Capsule[]; loading: boolean }>({
    q: null,
    items: [],
    loading: false,
  });
  constructor(q: () => string, enabled: () => boolean) {
    let live = 0;
    effect(() => {
      const query = q();
      if (!enabled()) return;
      const hit = Caps.cached(query);
      if (hit) {
        this.st.set({ q: query, items: hit, loading: false });
        return;
      }
      const t = ++live;
      this.st.update((s) => ({ ...s, loading: true }));
      Caps.search(query).then((items) => {
        if (t === live) this.st.set({ q: query, items, loading: false });
      });
    });
  }
}

/** Atom · capsule name with the typed part in bold */
@Component({
  selector: 'st-cap-mark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@if (parts(); as p) {
      {{ p[0] }}<b class="capsug-m">{{ p[1] }}</b
      >{{ p[2] }}
    } @else {
      {{ name() }}
    }`,
})
export class CapMarkComponent {
  readonly q = input('');
  readonly name = input('');
  readonly parts = computed(() => capMarkParts(this.q(), this.name()));
}

/** Molecule · dropdown list of capsules matching the name typed after `#` */
@Component({
  selector: 'st-cap-suggest',
  standalone: true,
  imports: [IconComponent, AtVListComponent, CapMarkComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    [class]="'capsug capsug-preview ' + cls()"
    (mousedown)="$event.preventDefault()"
  >
    <div class="capsug-h">
      <span class="capsug-hash"
        ><svg
          st-icon
          name="potion"
          [size]="14"
        ></svg></span
      >כמוסות
      @if (q()) {
        · “{{ qShown() }}”
      }
      @if (view().loading) {
        <span class="sk-spin capsug-spin"></span>
      }
      <span class="capsug-k"><span class="kbd">↑↓</span><span class="kbd">Enter</span></span>
    </div>
    <st-at-vlist
      [inf]="view()"
      [rowH]="42"
      [active]="active()"
      empty="אין כמוסה בשם הזה"
      [row]="rowT"
    />
    <ng-template
      #rowT
      let-c
      let-i="i"
    >
      <div
        class="capsug-it"
        [class.on]="i === active()"
        (mousemove)="i !== active() && activeChange.emit(i)"
        (click)="pick.emit(c)"
      >
        <span class="capsug-ic"
          ><svg
            st-icon
            name="potion"
            [size]="16"
          ></svg
        ></span>
        <span class="capsug-body"
          ><span class="capsug-nm"
            ><st-cap-mark
              [q]="q()"
              [name]="c.name" /></span
        ></span>
        <span class="capsug-n">{{ c.words.length }} מילים</span>
      </div>
    </ng-template>
  </div>`,
})
export class CapSuggestComponent {
  readonly q = input('');
  readonly items = input<Capsule[]>([]);
  readonly loading = input(false);
  readonly active = input(0);
  readonly cls = input('', { alias: 'className' });
  readonly activeChange = output<number>();
  readonly pick = output<Capsule>();
  readonly qShown = computed(() => (this.q() || '').replace(/_/g, ' '));
  private inf = new AtInfinite<Capsule>(
    () => this.items(),
    () => (this.q() || '') + '|' + this.items().length + '|' + (this.items()[0] ? this.items()[0].id : ''),
    12,
  );
  readonly view = computed<AtInfView<Capsule>>(() => {
    const base = {
      items: this.inf.items(),
      total: this.inf.total(),
      loading: this.inf.loading(),
      more: this.inf.more(),
      loadMore: () => this.inf.loadMore(),
    };
    return this.loading() ? { ...base, items: [], total: Math.max(base.total, 6), loading: true, more: false } : base;
  });
}

/** Molecule · the words inside one capsule (filterable — a capsule can hold hundreds) */
@Component({
  selector: 'st-cap-words',
  standalone: true,
  imports: [IconComponent, PortalDirective, FormsModule],
  changeDetection: ChangeDetectionStrategy.Default,
  template: ` <div
    stPortal
    #box
    class="capw"
    [style.top.px]="top"
    [style.right.px]="right"
    [style.width.px]="W"
    (mousedown)="$event.stopPropagation()"
  >
    <div class="capw-h">
      <span class="capw-ic"
        ><svg
          st-icon
          name="potion"
          [size]="17"
        ></svg
      ></span>
      <div class="capw-t">
        <b>{{ cap().name }}</b><span>{{ cap().words.length }} מילים · מספיקה התאמה לאחת מהן</span>
      </div>
    </div>
    @if (cap().words.length > 12) {
      <div class="capw-f">
        <svg
          st-icon
          name="search"
          [size]="14"
        ></svg
        ><input
          #f
          [ngModel]="flt()"
          (ngModelChange)="flt.set($event)"
          placeholder="סינון מילים בכמוסה…"
        />
      </div>
    }
    <div class="capw-list scroll">
      @for (w of list(); track w; let i = $index) {
        @if (i > 0) {
          <i class="capw-or">או</i>
        }
        <bdi class="capw-w">{{ w }}</bdi>
      }
      @if (!list().length) {
        <span class="capw-empty">אין מילה כזו בכמוסה</span>
      }
    </div>
  </div>`,
})
export class CapWordsComponent implements OnDestroy {
  readonly cap = input.required<Capsule>();
  readonly anchor = input<HTMLElement | null>(null);
  readonly closed = output<void>();
  private box = viewChild<ElementRef<HTMLElement>>('box');
  private f = viewChild<ElementRef<HTMLInputElement>>('f');
  readonly W = 320;
  top = 0;
  right = 0;
  readonly flt = signal('');
  readonly list = computed(() => {
    const t = this.flt().trim().toLowerCase(),
      w = this.cap().words;
    return t ? w.filter((x) => x.toLowerCase().includes(t)) : w;
  });
  private h = (e: MouseEvent) => {
    const b = this.box()?.nativeElement,
      a = this.anchor();
    if (b && !b.contains(e.target as Node) && !(a && a.contains(e.target as Node))) this.closed.emit();
  };
  private k = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      this.closed.emit();
    }
  };
  ngOnInit(): void {
    const r = this.anchor() ? this.anchor()!.getBoundingClientRect() : ({ bottom: 0, right: 0 } as DOMRect);
    this.right = Math.min(Math.max(8, innerWidth - r.right), innerWidth - this.W - 8);
    this.top = Math.min(r.bottom + 6, innerHeight - 340);
    window.addEventListener('mousedown', this.h);
    window.addEventListener('keydown', this.k, true);
    setTimeout(() => this.f()?.nativeElement.focus());
  }
  ngOnDestroy(): void {
    window.removeEventListener('mousedown', this.h);
    window.removeEventListener('keydown', this.k, true);
  }
}

/** Molecule · capsule chip (click → its words) */
@Component({
  selector: 'st-cap-chip',
  standalone: true,
  imports: [IconComponent, CapWordsComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @if (cap(); as c) {
      <span
        #ref
        [class]="'capchip capchip-tag' + (size() ? ' capchip-' + size() : '') + (open() ? ' open' : '')"
        title="כמוסה — לחץ להצגת המילים"
        (click)="$event.stopPropagation(); open.set(!open())"
      >
        <span class="capchip-hash"
          ><svg
            st-icon
            name="potion"
            [size]="13"
          ></svg
        ></span>
        <bdi class="capchip-nm">{{ c.name }}</bdi>
        <span class="capchip-n">{{ c.words.length }}</span>
        @if (removable()) {
          <button
            class="capchip-x"
            title="הסר כמוסה"
            (click)="$event.stopPropagation(); remove.emit()"
          >
            <svg
              st-icon
              name="close"
              [size]="11"
            ></svg>
          </button>
        }
      </span>
      @if (open()) {
        <st-cap-words
          [cap]="c"
          [anchor]="ref"
          (closed)="open.set(false)"
        />
      }
    } @else {
      <span class="capchip capchip-missing">#{{ id() }}</span>
    }`,
})
export class CapChipComponent {
  readonly id = input.required<string>();
  readonly size = input('');
  readonly removable = input(false, { transform: (v: any) => v === '' || !!v });
  readonly remove = output<void>();
  readonly open = signal(false);
  readonly cap = computed(() => Caps.get(this.id()));
}

/** Atom · small label next to a match — which capsule caught it */
@Component({
  selector: 'st-cap-tags',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@for (h of hits(); track h.id) {
    <span
      class="captag"
      [title]="h.title"
      >#{{ h.name }}</span
    >
  }`,
})
export class CapTagsComponent {
  readonly ids = input<string[]>([]);
  readonly hay = input('');
  readonly hits = computed(() =>
    (this.ids() || [])
      .filter((id) => Caps.hit(id, this.hay()))
      .map((id) => {
        const c = Caps.get(id)!,
          ws = Caps.hitWords(id, this.hay());
        return { id, name: c.name, title: 'נתפס בכמוסה “' + c.name + '” · ' + ws.slice(0, 5).join(', ') };
      }),
  );
}
