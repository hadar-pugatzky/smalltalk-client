import { Injectable, signal } from '@angular/core';
import { LOGO_LEAVING_MS, LOGO_LINES, LOGO_TALKING_MS, LOGO_TYPING_MS } from '../consts/easter-egg.consts';
import { LogoSpeech } from '../types/easter-egg.types';

/**
 * The app's easter eggs. Today: a double-click on the logo makes it "type" for a moment and say a line. The offline Snake game
 * (`features/easter-eggs/organisms/snake-game`) keeps its rules in `core/domain/snake.util.ts`.
 */
@Injectable({ providedIn: 'root' })
export class EasterEggService {
  public readonly $logoSpeech = signal<LogoSpeech | null>(null);
  private _lineIndex = -1;

  /** The logo "types", says the next line, then the bubble fades out. A double-click while it talks is ignored. */
  public logoTalk(): void {
    if (this.$logoSpeech()) {
      return;
    }
    this._lineIndex = (this._lineIndex + 1) % LOGO_LINES.length;
    const text = LOGO_LINES[this._lineIndex];
    this.$logoSpeech.set({ text, phase: 'typing' });
    setTimeout(() => this.$logoSpeech.set({ text, phase: 'talking' }), LOGO_TYPING_MS);
    setTimeout(() => this.$logoSpeech.set({ text, phase: 'leaving' }), LOGO_TYPING_MS + LOGO_TALKING_MS);
    setTimeout(() => this.$logoSpeech.set(null), LOGO_TYPING_MS + LOGO_TALKING_MS + LOGO_LEAVING_MS);
  }
}
