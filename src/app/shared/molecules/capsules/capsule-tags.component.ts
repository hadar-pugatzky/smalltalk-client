import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { Capsules } from '@core/domain/capsules.util';

/** Atom · small label next to a match — which capsule caught it */
@Component({
  selector: 'app-capsule-tags',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './capsule-tags.component.scss',
  templateUrl: './capsule-tags.component.html',
})
export class CapsuleTagsComponent {
  public readonly $ids = input<string[]>([], { alias: 'ids' });
  public readonly $haystack = input('', { alias: 'haystack' });
  public readonly $hits = computed(() =>
    (this.$ids() || [])
      .filter((id) => Capsules.hit(id, this.$haystack()))
      .map((id) => {
        const capsule = Capsules.get(id)!,
          words = Capsules.hitWords(id, this.$haystack());
        return {
          id,
          name: capsule.name,
          title: 'נתפס בכמוסה “' + capsule.name + '” · ' + words.slice(0, 5).join(', '),
        };
      }),
  );
}
