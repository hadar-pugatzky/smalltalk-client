import { Component, ChangeDetectionStrategy, input, output, computed, inject, ElementRef } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { PDV_TITLES } from '@features/search/consts/facets.consts';

/** Atom · edge strip per pane: click toggles, drag toward the pane collapses, drag away resizes */
@Component({
  selector: 'st-pane-divider',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  host: { style: 'display:contents' },
  templateUrl: './pane-divider.component.html',
  styleUrl: './pane-divider.component.scss',
})
export class PaneDividerComponent {
  readonly side = input('res');
  readonly open = input(false);
  readonly always = input(false);
  readonly minW = input(42);
  readonly maxW = input(560);
  readonly closed = output<void>();
  readonly opened = output<void>();
  readonly resized = output<number>();
  readonly titles = PDV_TITLES;
  readonly on = computed(() => this.open() || this.always());
  private d: any = null;
  private host = inject(ElementRef);
  toggle(): void {
    if (this.open()) this.closed.emit();
    else this.opened.emit();
  }
  private setW(el: HTMLElement, w: number) {
    el.style.flexBasis = w + 'px';
    el.style.width = w + 'px';
  }
  down(e: PointerEvent): void {
    if (e.button !== 0) return;
    const btn = e.currentTarget as HTMLElement;
    // the pane is the previous element sibling of the divider (host uses display:contents)
    let tgt = btn.previousElementSibling as HTMLElement | null;
    if (!tgt) {
      const h = this.host.nativeElement as HTMLElement;
      tgt = h.previousElementSibling as HTMLElement | null;
      while (tgt && getComputedStyle(tgt).display === 'contents') tgt = tgt.lastElementChild as HTMLElement | null;
    }
    if (!tgt) return;
    const par = (this.host.nativeElement as HTMLElement).parentElement,
      zone = par && par.classList.contains('fr-zone') ? par : null;
    const tr = tgt.getBoundingClientRect(),
      br = btn.getBoundingClientRect();
    this.d = {
      x: e.clientX,
      moved: false,
      btn,
      tgt,
      zone,
      w0: tr.width,
      z0: zone ? zone.getBoundingClientRect().width : 0,
      sign: tr.left + tr.width / 2 > br.left + br.width / 2 ? 1 : -1,
      sv: [tgt.style.cssText, zone ? zone.style.cssText : ''],
      w: tr.width,
      arm: false,
    };
    btn.setPointerCapture(e.pointerId);
  }
  move(e: PointerEvent): void {
    const d = this.d;
    if (!d) return;
    const dx = (e.clientX - d.x) * d.sign;
    if (!d.moved) {
      if (Math.abs(dx) < 4) return;
      d.moved = true;
      document.body.classList.add('pdv-dragging');
    }
    const w = Math.max(this.minW(), Math.min(this.maxW(), d.w0 - dx));
    d.w = w;
    this.setW(d.tgt, w);
    if (d.zone) this.setW(d.zone, d.z0 - (d.w0 - w));
    const cut = this.minW() + 110,
      arm = this.open() ? w < cut : w >= cut;
    d.btn.classList.toggle('arm', arm);
    d.arm = arm;
  }
  up(): void {
    const d = this.d;
    this.d = null;
    if (!d) return;
    d.btn.classList.remove('arm');
    if (!d.moved) {
      this.toggle();
      return;
    }
    const open = this.open(),
      keep = open ? !d.arm : d.arm;
    if (!keep) document.body.classList.remove('pdv-dragging');
    d.tgt.style.cssText = d.sv[0];
    if (d.zone) d.zone.style.cssText = d.sv[1];
    if (keep) {
      this.resized.emit(Math.round(d.w));
      if (!open) this.toggle();
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('pdv-dragging')));
    } else if (open) this.toggle();
  }
}
