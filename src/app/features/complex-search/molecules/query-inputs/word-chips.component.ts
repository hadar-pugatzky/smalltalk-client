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
import { CapsuleChipComponent } from '@shared/molecules/capsules/capsule-chip.component';
import { CapsuleSuggestComponent } from '@shared/molecules/capsules/capsule-suggest.component';
import { CapsuleSearch } from '@shared/molecules/capsules/capsules.util';
import { Capsule } from '@core/types/capsules.types';
import { Capsules, isCapsuleToken, capsuleTokenId } from '@core/domain/capsules.util';
import { CAPSULE_PREFIX } from '@core/consts/capsules.consts';

/** Molecule · chip input for word lists ("#" opens the capsule picker) */
@Component({
  selector: 'app-word-chips',
  standalone: true,
  imports: [IconComponent, FormsModule, PortalDirective, CapsuleChipComponent, CapsuleSuggestComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './word-chips.component.scss',
  templateUrl: './word-chips.component.html',
})
export class WordChipsComponent {
  public readonly $value = input<string[]>([], { alias: 'value' });
  public readonly $tone = input('must', { alias: 'tone' });
  public readonly $placeholder = input('', { alias: 'placeholder' });
  public readonly wordsChange = output<string[]>();
  private _$box = viewChild<ElementRef<HTMLElement>>('box');
  private _$input = viewChild<ElementRef<HTMLInputElement>>('wordInput');
  public readonly $draft = signal('');
  public readonly $focus = signal(false);
  public readonly $active = signal(0);
  public readonly $off = signal(false);
  public readonly $capsuleSearchTerm = computed(() => (this.$draft().startsWith('#') ? this.$draft().slice(1) : null));
  public readonly $capsuleOn = computed(() => this.$focus() && this.$capsuleSearchTerm() !== null && !this.$off());
  public readonly suggest = new CapsuleSearch(
    () => this.$capsuleSearchTerm() || '',
    () => this.$capsuleOn(),
  );
  public readonly $items = computed<Capsule[]>(() => {
    if (!this.$capsuleOn()) {
      return [];
    }
    const state = this.suggest.$state(),
      searchTerm = this.$capsuleSearchTerm()!;
    return state.q === searchTerm ? state.items : Capsules.cached(searchTerm) || state.items;
  });
  public readonly $activeIndex = computed(() => Math.min(this.$active(), Math.max(0, this.$items().length - 1)));
  public isCapsule = isCapsuleToken;
  public capsuleId = capsuleTokenId;
  public windowWidth = () => window.innerWidth;
  public suggestWidth = (rect: DOMRect) => Math.max(300, Math.min(rect.width, 380));
  public rect(): DOMRect | null {
    return this._$box()?.nativeElement.getBoundingClientRect() || null;
  }
  public focusInput(): void {
    this._$input()?.nativeElement.focus();
  }
  public removeWord(word: string): void {
    this.wordsChange.emit(this.$value().filter((item) => item !== word));
  }
  public commit(): void {
    const word = this.$draft().trim();
    if (word && word !== '#' && !this.$value().includes(word)) {
      this.wordsChange.emit([...this.$value(), word]);
    }
    this.$draft.set('');
  }
  public pickCapsule(capsule: Capsule): void {
    const token = CAPSULE_PREFIX + capsule.id;
    if (!this.$value().includes(token)) {
      this.wordsChange.emit([...this.$value(), token]);
    }
    this.$draft.set('');
    this.$active.set(0);
  }
  public onKey(event: KeyboardEvent): void {
    const its = this.$items(),
      isOn = this.$capsuleOn();
    if (isOn && its.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const count = its.length;
      this.$active.update((active) =>
        event.key === 'ArrowDown' ? Math.min(active + 1, count - 1) : Math.max(active - 1, 0),
      );
    } else if (isOn && its.length && (event.key === 'Enter' || event.key === 'Tab')) {
      event.preventDefault();
      this.pickCapsule(its[this.$activeIndex()]);
    } else if (isOn && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.$off.set(true);
    } else if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.commit();
    } else if (event.key === 'Backspace' && !this.$draft() && this.$value().length) {
      this.wordsChange.emit(this.$value().slice(0, -1));
    }
  }
  public onBlur(): void {
    this.$focus.set(false);
    if (this.$capsuleSearchTerm() === null) {
      this.commit();
    }
  }
}
