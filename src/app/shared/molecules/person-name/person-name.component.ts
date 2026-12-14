import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { D } from '@core/data/corpus.db';
import { Nick, nkOn } from '@core/domain/nickname.util';
import { stNameMenu } from '@core/domain/name-menu.util';
import { NickTagComponent } from '../nick-tag/nick-tag.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';

/** Molecule · a person's display name: nickname tag, hover tooltip with the original name, right-click name menu. */
@Component({
  selector: 'st-pname',
  standalone: true,
  imports: [NickTagComponent, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <span
      [class]="'pname' + (cls() ? ' ' + cls() : '')"
      (mouseenter)="enter($event)"
      (mouseleave)="leave()"
      (contextmenu)="menu($event)"
    >
      <bdi>{{ label() }}</bdi><st-nick-tag
        [id]="id()"
        [size]="tagSize()"
      />
    </span>
    @if (tip(); as r) {
      <div
        stPortal
        class="nk-tip"
        #tipEl
        [style.left.px]="pos().left"
        [style.top.px]="pos().top"
      >
        @if (show()) {
          <span class="h"
            ><i
              class="nk-tag"
              style="width:10px;height:10px;opacity:1"
            ></i>
            כינוי</span
          >
          <span
            >שם מקורי:
            <b
              ><bdi>{{ orig() }}</bdi></b
            ></span
          >
        } @else {
          <span class="h"
            ><i
              class="nk-tag o"
              style="width:10px;height:10px;opacity:1"
            ></i>
            יש כינוי</span
          >
          <span
            >כינוי:
            <b
              ><bdi>{{ rec()?.nickname }}</bdi></b
            ></span
          >
        }
        <span class="m">ניתן {{ by() }} · {{ when() }}</span>
        <span class="k">לחיצה ימנית לעריכה</span>
      </div>
    }`,
})
export class PersonNameComponent implements OnDestroy {
  readonly id = input<string>('');
  readonly text = input<string | null>(null);
  readonly cls = input<string>('', { alias: 'className' });
  readonly extra = input<any>(null);
  readonly tagSize = input<number>(12);
  readonly noMenu = input(false, { transform: (v: any) => v === '' || !!v });

  readonly tip = signal<DOMRect | null>(null);
  readonly pos = signal({ left: -9999, top: -9999 });
  private tmr: any = 0;
  private host = inject(ElementRef);

  label(): string {
    Nick.version();
    if (this.text() != null) return this.text()!;
    const p: any = D.P[this.id()] || D.subjectById[this.id()];
    return p ? p.name : this.id();
  }
  show = () => Nick.show;
  rec = () => Nick.rec(this.id());
  orig = () => Nick.orig(this.id());
  by = () => {
    const r = this.rec();
    return !r ? '' : r.setBy === Nick.me.id ? 'על ידך' : 'ע״י ' + Nick.member(r.setBy).name;
  };
  when = () => {
    const r = this.rec();
    return r ? Nick.when(r.setAt) : '';
  };

  enter(e: MouseEvent): void {
    if (!nkOn(this.id())) return;
    const el = e.currentTarget as HTMLElement;
    clearTimeout(this.tmr);
    this.tmr = setTimeout(() => {
      const rect = el.getBoundingClientRect();
      this.tip.set(rect);
      requestAnimationFrame(() => {
        const t = document.querySelector('body > .nk-tip') as HTMLElement;
        if (!t) return;
        const w = t.offsetWidth,
          h = t.offsetHeight;
        let top = rect.bottom + 6;
        if (top + h > innerHeight - 8) top = rect.top - h - 6;
        const left = Math.min(Math.max(8, rect.left + rect.width / 2 - w / 2), innerWidth - w - 8);
        this.pos.set({ left, top });
      });
    }, 400);
  }
  leave(): void {
    clearTimeout(this.tmr);
    this.tip.set(null);
    this.pos.set({ left: -9999, top: -9999 });
  }
  menu(e: MouseEvent): void {
    if (this.noMenu()) return;
    this.leave();
    stNameMenu(e, this.id(), this.extra());
  }
  ngOnDestroy(): void {
    clearTimeout(this.tmr);
  }
}
