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
  selector: 'app-word-chips',
  standalone: true,
  imports: [IconComponent, FormsModule, PortalDirective, CapChipComponent, CapSuggestComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './word-chips.component.scss',
  templateUrl: './word-chips.component.html',
})
export class WordChipsComponent {
  public readonly $value = input<string[]>([], { alias: 'value' });
  public readonly $tone = input('must', { alias: 'tone' });
  public readonly $placeholder = input('', { alias: 'placeholder' });
  public readonly change = output<string[]>();
  private _$box = viewChild<ElementRef<HTMLElement>>('box');
  private _$inp = viewChild<ElementRef<HTMLInputElement>>('inp');
  public readonly $draft = signal('');
  public readonly $focus = signal(false);
  public readonly $act = signal(0);
  public readonly $off = signal(false);
  public readonly $capQ = computed(() => (this.$draft().startsWith('#') ? this.$draft().slice(1) : null));
  public readonly $capOn = computed(() => this.$focus() && this.$capQ() !== null && !this.$off());
  public readonly sug = new CapSearch(
    () => this.$capQ() || '',
    () => this.$capOn(),
  );
  public readonly $items = computed<Capsule[]>(() => {
    if (!this.$capOn()) {
      return [];
    }
    const s = this.sug.$st(),
      q = this.$capQ()!;
    return s.q === q ? s.items : Caps.cached(q) || s.items;
  });
  public readonly $actIx = computed(() => Math.min(this.$act(), Math.max(0, this.$items().length - 1)));
  public isCap = isCapTok;
  public capId = capTokId;
  public innerW = () => window.innerWidth;
  public sugW = (r: DOMRect) => Math.max(300, Math.min(r.width, 380));
  public rect(): DOMRect | null {
    return this._$box()?.nativeElement.getBoundingClientRect() || null;
  }
  public focusInput(): void {
    this._$inp()?.nativeElement.focus();
  }
  public removeW(w: string): void {
    this.change.emit(this.$value().filter((x) => x !== w));
  }
  public commit(): void {
    const w = this.$draft().trim();
    if (w && w !== '#' && !this.$value().includes(w)) {
      this.change.emit([...this.$value(), w]);
    }
    this.$draft.set('');
  }
  public pickCap(c: Capsule): void {
    const t = CAP_PREFIX + c.id;
    if (!this.$value().includes(t)) {
      this.change.emit([...this.$value(), t]);
    }
    this.$draft.set('');
    this.$act.set(0);
  }
  public onKey(e: KeyboardEvent): void {
    const its = this.$items(),
      isOn = this.$capOn();
    if (isOn && its.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const n = its.length;
      this.$act.update((a) => (e.key === 'ArrowDown' ? Math.min(a + 1, n - 1) : Math.max(a - 1, 0)));
    } else if (isOn && its.length && (e.key === 'Enter' || e.key === 'Tab')) {
      e.preventDefault();
      this.pickCap(its[this.$actIx()]);
    } else if (isOn && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.$off.set(true);
    } else if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      this.commit();
    } else if (e.key === 'Backspace' && !this.$draft() && this.$value().length) {
      this.change.emit(this.$value().slice(0, -1));
    }
  }
  public onBlur(): void {
    this.$focus.set(false);
    if (this.$capQ() === null) {
      this.commit();
    }
  }
}
