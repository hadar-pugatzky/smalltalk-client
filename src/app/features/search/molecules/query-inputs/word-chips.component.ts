import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  viewChild,
  ElementRef,
  signal,
  computed,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { CapChipComponent } from '@shared/molecules/capsules/cap-chip.component';
import { CapSuggestComponent } from '@shared/molecules/capsules/cap-suggest.component';
import { CapSearch } from '@shared/molecules/capsules/capsules.util';
import { Capsule } from '@core/types/capsules.types';
import { Caps, isCapTok, capTokId } from '@core/domain/capsules.util';
import { CAP_PREFIX } from '@core/consts/capsules.consts';

/** Molecule · chip input for word lists ("#" opens the capsule picker) */
@Component({
  selector: 'st-word-chips',
  standalone: true,
  imports: [IconComponent, FormsModule, PortalDirective, CapChipComponent, CapSuggestComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './word-chips.component.scss',
  templateUrl: './word-chips.component.html',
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
