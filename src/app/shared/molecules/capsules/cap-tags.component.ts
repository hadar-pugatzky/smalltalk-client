import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { Caps } from '@core/domain/capsules.util';

/** Atom · small label next to a match — which capsule caught it */
@Component({
  selector: 'app-cap-tags',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './cap-tags.component.scss',
  templateUrl: './cap-tags.component.html',
})
export class CapTagsComponent {
  public readonly $ids = input<string[]>([], { alias: 'ids' });
  public readonly $hay = input('', { alias: 'hay' });
  public readonly $hits = computed(() =>
    (this.$ids() || [])
      .filter((id) => Caps.hit(id, this.$hay()))
      .map((id) => {
        const c = Caps.get(id)!,
          ws = Caps.hitWords(id, this.$hay());
        return { id, name: c.name, title: 'נתפס בכמוסה “' + c.name + '” · ' + ws.slice(0, 5).join(', ') };
      }),
  );
}
