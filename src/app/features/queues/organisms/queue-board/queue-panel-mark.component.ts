import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';

/** Atom · text with the first occurrence of `w` marked */
@Component({
  selector: 'app-queue-panel-mark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './queue-panel-mark.component.scss',
  templateUrl: './queue-panel-mark.component.html',
})
export class QueuePanelMarkComponent {
  public readonly $text = input('', { alias: 'text' });
  public readonly $width = input('', { alias: 'width' });
  public readonly $parts = computed(() => {
    const text = this.$text() || '',
      word = this.$width() || '';
    if (!text || !word) {
      return null;
    }
    const found = text.toLowerCase().indexOf(word.toLowerCase());
    if (found < 0) {
      return null;
    }
    return [text.slice(0, found), text.slice(found, found + word.length), text.slice(found + word.length)];
  });
}
