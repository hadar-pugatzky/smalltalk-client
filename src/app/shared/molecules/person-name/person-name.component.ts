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
  selector: 'app-pname',
  standalone: true,
  imports: [NickTagComponent, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './person-name.component.scss',
  templateUrl: './person-name.component.html',
})
export class PersonNameComponent implements OnDestroy {
  public readonly $id = input<string>('', { alias: 'id' });
  public readonly $text = input<string | null>(null, { alias: 'text' });
  public readonly $cls = input<string>('', { alias: 'className' });
  public readonly $extra = input<any>(null, { alias: 'extra' });
  public readonly $tagSize = input<number>(12, { alias: 'tagSize' });
  public readonly $noMenu = input(false, { alias: 'noMenu', transform: (v: any) => v === '' || !!v });

  public readonly $tip = signal<DOMRect | null>(null);
  public readonly $pos = signal({ left: -9999, top: -9999 });
  private _tmr: any = 0;
  private _host = inject(ElementRef);

  public label(): string {
    Nick.version();
    if (this.$text() != null) {
      return this.$text()!;
    }
    const p: any = D.P[this.$id()] || D.subjectById[this.$id()];
    return p ? p.name : this.$id();
  }
  public show = () => Nick.show;
  public rec = () => Nick.rec(this.$id());
  public orig = () => Nick.orig(this.$id());
  public by = () => {
    const r = this.rec();
    return !r ? '' : r.setBy === Nick.me.id ? 'על ידך' : 'ע״י ' + Nick.member(r.setBy).name;
  };
  public when = () => {
    const r = this.rec();
    return r ? Nick.when(r.setAt) : '';
  };

  public enter(e: MouseEvent): void {
    if (!nkOn(this.$id())) {
      return;
    }
    const el = e.currentTarget as HTMLElement;
    clearTimeout(this._tmr);
    this._tmr = setTimeout(() => {
      const rect = el.getBoundingClientRect();
      this.$tip.set(rect);
      requestAnimationFrame(() => {
        const t = document.querySelector('body > .nk-tip') as HTMLElement;
        if (!t) {
          return;
        }
        const w = t.offsetWidth,
          h = t.offsetHeight;
        /* flip above the name when there is no room below */
        const top = rect.bottom + 6 + h > innerHeight - 8 ? rect.top - h - 6 : rect.bottom + 6;
        const left = Math.min(Math.max(8, rect.left + rect.width / 2 - w / 2), innerWidth - w - 8);
        this.$pos.set({ left, top });
      });
    }, 400);
  }
  public leave(): void {
    clearTimeout(this._tmr);
    this.$tip.set(null);
    this.$pos.set({ left: -9999, top: -9999 });
  }
  public menu(e: MouseEvent): void {
    if (this.$noMenu()) {
      return;
    }
    this.leave();
    stNameMenu(e, this.$id(), this.$extra());
  }
  public ngOnDestroy(): void {
    clearTimeout(this._tmr);
  }
}
