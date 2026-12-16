import { Component, ChangeDetectionStrategy, input, output, computed, inject, ElementRef } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { PDV_TITLES } from '@features/complex-search/consts/facets.consts';

/** Atom · edge strip per pane: click toggles, drag toward the pane collapses, drag away resizes */
/** a `display: contents` wrapper has no box of its own: descend to its last child until one does */
function innerPane(el: HTMLElement | null): HTMLElement | null {
  return el && getComputedStyle(el).display === 'contents' ? innerPane(el.lastElementChild as HTMLElement | null) : el;
}

@Component({
  selector: 'app-pane-divider',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  host: { style: 'display:contents' },
  templateUrl: './pane-divider.component.html',
  styleUrl: './pane-divider.component.scss',
})
export class PaneDividerComponent {
  public readonly $side = input('res', { alias: 'side' });
  public readonly $open = input(false, { alias: 'open' });
  public readonly $always = input(false, { alias: 'always' });
  public readonly $minW = input(42, { alias: 'minW' });
  public readonly $maxW = input(560, { alias: 'maxW' });
  public readonly closed = output<void>();
  public readonly opened = output<void>();
  public readonly resized = output<number>();
  public readonly titles = PDV_TITLES;
  public readonly $on = computed(() => this.$open() || this.$always());
  private _d: any = null;
  private _host = inject(ElementRef);
  public toggle(): void {
    if (this.$open()) {
      this.closed.emit();
    } else {
      this.opened.emit();
    }
  }
  private _setW(el: HTMLElement, w: number) {
    el.style.flexBasis = w + 'px';
    el.style.width = w + 'px';
  }
  public down(e: PointerEvent): void {
    if (e.button !== 0) {
      return;
    }
    const btn = e.currentTarget as HTMLElement;
    // the pane is the previous element sibling of the divider (host uses display:contents)
    const tgt =
      (btn.previousElementSibling as HTMLElement | null) ||
      innerPane((this._host.nativeElement as HTMLElement).previousElementSibling as HTMLElement | null);
    if (!tgt) {
      return;
    }
    const par = (this._host.nativeElement as HTMLElement).parentElement,
      zone = par && par.classList.contains('fr-zone') ? par : null;
    const tr = tgt.getBoundingClientRect(),
      br = btn.getBoundingClientRect();
    this._d = {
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
  public move(e: PointerEvent): void {
    const d = this._d;
    if (!d) {
      return;
    }
    const dx = (e.clientX - d.x) * d.sign;
    if (!d.moved) {
      if (Math.abs(dx) < 4) {
        return;
      }
      d.moved = true;
      document.body.classList.add('pdv-dragging');
    }
    const w = Math.max(this.$minW(), Math.min(this.$maxW(), d.w0 - dx));
    d.w = w;
    this._setW(d.tgt, w);
    if (d.zone) {
      this._setW(d.zone, d.z0 - (d.w0 - w));
    }
    const cut = this.$minW() + 110,
      isArm = this.$open() ? w < cut : w >= cut;
    d.btn.classList.toggle('arm', isArm);
    d.arm = isArm;
  }
  public up(): void {
    const d = this._d;
    this._d = null;
    if (!d) {
      return;
    }
    d.btn.classList.remove('arm');
    if (!d.moved) {
      this.toggle();
      return;
    }
    const isOpen = this.$open(),
      keep = isOpen ? !d.arm : d.arm;
    if (!keep) {
      document.body.classList.remove('pdv-dragging');
    }
    d.tgt.style.cssText = d.sv[0];
    if (d.zone) {
      d.zone.style.cssText = d.sv[1];
    }
    if (keep) {
      this.resized.emit(Math.round(d.w));
      if (!isOpen) {
        this.toggle();
      }
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('pdv-dragging')));
    } else if (isOpen) {
      this.toggle();
    }
  }
}
