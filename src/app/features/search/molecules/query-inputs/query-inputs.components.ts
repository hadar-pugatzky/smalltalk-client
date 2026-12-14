import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Caps, capTokId, isCapTok } from '@core/domain/capsules.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { CapChipComponent, CapSearch, CapSuggestComponent } from '@shared/molecules/capsules/capsules.components';
import { CAP_PREFIX } from '@core/domain/capsules.consts';
import { Capsule } from '@core/types/capsules.types';
import { PickOpt } from '@features/search/types/query-builder.types';

/** Molecule · chip input for word lists ("#" opens the capsule picker) */
@Component({
  selector: 'st-word-chips',
  standalone: true,
  imports: [IconComponent, FormsModule, PortalDirective, CapChipComponent, CapSuggestComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    #box
    [class]="'wchips tone-' + tone()"
    (click)="focusInput()"
  >
    @for (w of value(); track w) {
      @if (isCap(w)) {
        <st-cap-chip
          [id]="capId(w)"
          [removable]="true"
          (remove)="removeW(w)"
        />
      } @else {
        <span class="wchip"
          >{{ w
          }}<button (click)="$event.stopPropagation(); removeW(w)">
            <svg
              st-icon
              name="close"
              [size]="11"
            ></svg></button
        ></span>
      }
    }
    <input
      #inp
      [ngModel]="draft()"
      (ngModelChange)="draft.set($event); act.set(0); off.set(false); focus.set(true)"
      [placeholder]="value().length ? '' : placeholder()"
      (focus)="focus.set(true)"
      (keydown)="onKey($event)"
      (blur)="onBlur()"
    />
    @if (capOn() && rect(); as r) {
      <div stPortal>
        <st-cap-suggest
          [q]="capQ() || ''"
          [items]="items()"
          [loading]="sug.st().loading"
          [active]="actIx()"
          (activeChange)="act.set($event)"
          (pick)="pickCap($event)"
          className="capsug-float"
          [style.position]="'fixed'"
          [style.top.px]="r.bottom + 4"
          [style.right.px]="innerW() - r.right"
          [style.width.px]="sugW(r)"
        />
      </div>
    }
  </div>`,
})
export class WordChipsComponent {
  readonly value = input<string[]>([]);
  readonly tone = input('must');
  readonly placeholder = input('');
  readonly change = output<string[]>();
  private box = viewChild<ElementRef<HTMLElement>>('box');
  private inp = viewChild<ElementRef<HTMLInputElement>>('inp');
  readonly draft = signal('');
  readonly focus = signal(false);
  readonly act = signal(0);
  readonly off = signal(false);
  readonly capQ = computed(() => (this.draft().startsWith('#') ? this.draft().slice(1) : null));
  readonly capOn = computed(() => this.focus() && this.capQ() !== null && !this.off());
  readonly sug = new CapSearch(
    () => this.capQ() || '',
    () => this.capOn(),
  );
  readonly items = computed<Capsule[]>(() => {
    if (!this.capOn()) return [];
    const s = this.sug.st(),
      q = this.capQ()!;
    return s.q === q ? s.items : Caps.cached(q) || s.items;
  });
  readonly actIx = computed(() => Math.min(this.act(), Math.max(0, this.items().length - 1)));
  isCap = isCapTok;
  capId = capTokId;
  innerW = () => window.innerWidth;
  sugW = (r: DOMRect) => Math.max(300, Math.min(r.width, 380));
  rect(): DOMRect | null {
    return this.box()?.nativeElement.getBoundingClientRect() || null;
  }
  focusInput(): void {
    this.inp()?.nativeElement.focus();
  }
  removeW(w: string): void {
    this.change.emit(this.value().filter((x) => x !== w));
  }
  commit(): void {
    const w = this.draft().trim();
    if (w && w !== '#' && !this.value().includes(w)) this.change.emit([...this.value(), w]);
    this.draft.set('');
  }
  pickCap(c: Capsule): void {
    const t = CAP_PREFIX + c.id;
    if (!this.value().includes(t)) this.change.emit([...this.value(), t]);
    this.draft.set('');
    this.act.set(0);
  }
  onKey(e: KeyboardEvent): void {
    const its = this.items(),
      on = this.capOn();
    if (on && its.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const n = its.length;
      this.act.update((a) => (e.key === 'ArrowDown' ? Math.min(a + 1, n - 1) : Math.max(a - 1, 0)));
    } else if (on && its.length && (e.key === 'Enter' || e.key === 'Tab')) {
      e.preventDefault();
      this.pickCap(its[this.actIx()]);
    } else if (on && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.off.set(true);
    } else if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      this.commit();
    } else if (e.key === 'Backspace' && !this.draft() && this.value().length)
      this.change.emit(this.value().slice(0, -1));
  }
  onBlur(): void {
    this.focus.set(false);
    if (this.capQ() === null) this.commit();
  }
}

/** Molecule · multi-select value picker (senders / chats / languages) */
@Component({
  selector: 'st-value-picker',
  standalone: true,
  imports: [IconComponent, FormsModule, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    class="vpick"
    (stOutside)="open.set(false)"
  >
    <div
      class="vpick-field"
      (click)="open.set(!open())"
    >
      @if (!sel().length) {
        <span class="vph">{{ placeholder() }}</span>
      }
      @for (o of sel(); track o.id) {
        <span class="wchip">
          @if (o.color) {
            <i
              class="vdot"
              [style.background]="o.color"
            ></i>
          }
          {{ o.label
          }}<button (click)="$event.stopPropagation(); toggle(o.id)">
            <svg
              st-icon
              name="close"
              [size]="11"
            ></svg></button
        ></span>
      }
      <svg
        st-icon
        name="chevdown"
        [size]="15"
        class="vpick-chev"
      ></svg>
    </div>
    @if (open()) {
      <div class="vpick-menu scroll">
        <input
          #s
          class="vpick-srch"
          [ngModel]="q()"
          (ngModelChange)="q.set($event)"
          placeholder="סינון…"
          [attr.autofocus]="true"
        />
        @for (o of list(); track o.id) {
          <div
            class="vpick-item"
            [class.on]="value().includes(o.id)"
            (click)="toggle(o.id)"
          >
            <span class="vchk">
              @if (value().includes(o.id)) {
                <svg
                  st-icon
                  name="check"
                  [size]="13"
                ></svg>
              }
            </span>
            @if (o.color) {
              <i
                class="vdot"
                [style.background]="o.color"
              ></i>
            }
            <span class="vlbl">{{ o.label }}</span>
            @if (o.sub) {
              <span class="vsub">{{ o.sub }}</span>
            }
          </div>
        }
        @if (!list().length) {
          <div class="vpick-empty">אין תוצאות</div>
        }
      </div>
    }
  </div>`,
})
export class ValuePickerComponent {
  readonly options = input<PickOpt[]>([]);
  readonly value = input<string[]>([]);
  readonly placeholder = input('');
  readonly change = output<string[]>();
  readonly open = signal(false);
  readonly q = signal('');
  readonly sel = computed(() => this.options().filter((o) => this.value().includes(o.id)));
  readonly list = computed(() => {
    const q = this.q().toLowerCase();
    return this.options().filter((o) => o.label.toLowerCase().includes(q));
  });
  toggle(id: string): void {
    const v = this.value();
    this.change.emit(v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  }
}
