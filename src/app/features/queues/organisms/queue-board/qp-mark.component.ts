import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';

/** Atom · text with the first occurrence of `w` marked */
@Component({
  selector: 'app-qp-mark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './qp-mark.component.scss',
  templateUrl: './qp-mark.component.html',
})
export class QpMarkComponent {
  public readonly $text = input('', { alias: 'text' });
  public readonly $w = input('', { alias: 'w' });
  public readonly $parts = computed(() => {
    const t = this.$text() || '',
      w = this.$w() || '';
    if (!t || !w) {
      return null;
    }
    const i = t.toLowerCase().indexOf(w.toLowerCase());
    if (i < 0) {
      return null;
    }
    return [t.slice(0, i), t.slice(i, i + w.length), t.slice(i + w.length)];
  });
}
