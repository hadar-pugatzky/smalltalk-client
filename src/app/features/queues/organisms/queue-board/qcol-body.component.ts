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
  selector: 'st-qcol-body',
  standalone: true,
  imports: [IconComponent, NgTemplateOutlet, SkelComponent, SkelNoteComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './qcol-body.component.scss',
  templateUrl: './qcol-body.component.html',
})
export class QColBodyComponent {
  readonly G = input<QGroupRow[]>([]);
  readonly card = input.required<TemplateRef<any>>();
  readonly dense = input(false);
  readonly loading = input(false);
  readonly fade = input(false);
  readonly empty = input('');
  readonly resetKey = input('');
  readonly inf = new Infinite<QGroupRow>(
    () => this.G(),
    () => this.resetKey(),
    20,
    20,
  );
  skW = skW;
  rng = (n: number) => Array.from({ length: n }, (_, i) => i);
  kOf = (g: QGroupRow) => g.q + g.c + g.items[0].id;
  onScroll(e: Event): void {
    const el = e.target as HTMLElement;
    if (!this.loading() && el.scrollTop + el.clientHeight >= el.scrollHeight - 240) this.inf.request();
  }
}
