import { Component, ChangeDetectionStrategy, input, TemplateRef } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { NgTemplateOutlet } from '@angular/common';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkelNoteComponent } from '@shared/atoms/skeleton/skel-note.component';
import { QGroupRow } from '@features/queues/types/queue-board.types';
import { Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { skW } from '@core/ui-state/skeleton-clock.util';

/** Molecule · a queue column body: initial skeleton + paged reveal */
@Component({
  selector: 'app-qcol-body',
  standalone: true,
  imports: [IconComponent, NgTemplateOutlet, SkelComponent, SkelNoteComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './qcol-body.component.scss',
  templateUrl: './qcol-body.component.html',
})
export class QColBodyComponent {
  public readonly $G = input<QGroupRow[]>([], { alias: 'G' });
  public readonly $card = input.required<TemplateRef<any>>({ alias: 'card' });
  public readonly $dense = input(false, { alias: 'dense' });
  public readonly $loading = input(false, { alias: 'loading' });
  public readonly $fade = input(false, { alias: 'fade' });
  public readonly $empty = input('', { alias: 'empty' });
  public readonly $resetKey = input('', { alias: 'resetKey' });
  public readonly inf = new Infinite<QGroupRow>(
    () => this.$G(),
    () => this.$resetKey(),
    20,
    20,
  );
  public skW = skW;
  public rng = (n: number) => Array.from({ length: n }, (_, i) => i);
  public kOf = (g: QGroupRow) => g.q + g.c + g.items[0].id;
  public onScroll(e: Event): void {
    const el = e.target as HTMLElement;
    if (!this.$loading() && el.scrollTop + el.clientHeight >= el.scrollHeight - 240) {
      this.inf.request();
    }
  }
}
