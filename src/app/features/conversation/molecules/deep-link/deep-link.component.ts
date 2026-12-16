import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { stCopy } from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { Chat } from '@core/types/corpus.types';

/** Molecule · deep-link bar under the conversation (the message in the centre + active searches) */
@Component({
  selector: 'app-deep-link',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './deep-link.component.scss',
  templateUrl: './deep-link.component.html',
})
export class DeepLinkComponent {
  private _store = inject(AppStore);
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly $s = computed(() => this._store.$st());
  public readonly $msg = computed(() => this.$s().deepLinkMsg || this.$chat().days[0].msgs[0].id);
  public readonly $segs = computed(() =>
    `smalltalk://${this.$chat().app.id}/${this.$chat().id}/${this.$msg()}`.split('/'),
  );
  public readonly $parts = computed(() => {
    const s = this.$s(),
      parts: any[] = [];
    if (s.cxRan) {
      const m = /[#&]q=([^&]+)/.exec(location.hash || '');
      if (m) {
        parts.push(['q', m[1], true]);
      }
    }
    if (s.subjectId) {
      parts.push(['u', s.subjectId]);
    }
    if (s.usrSearch) {
      parts.push(['us', s.usrSearch]);
    }
    if (s.listSearch) {
      parts.push(['ls', s.listSearch]);
    }
    if (s.chatSearchOpen && s.chatSearch) {
      parts.push(['cs', s.chatSearch]);
    }
    return parts;
  });
  public copy(): void {
    const s = this.$s(),
      parts = this.$parts();
    const qs = parts.map((p) => p[0] + '=' + (p[2] ? p[1] : encodeURIComponent(p[1]))).join('&');
    const share =
      location.origin +
      location.pathname +
      location.search +
      '#' +
      ['app=' + encodeURIComponent(s.appId), 'c=' + this.$chat().id, 'm=' + this.$msg()]
        .concat(qs ? [qs] : [])
        .join('&');
    stCopy(share);
    this._store.dispatch({
      type: 'TOAST',
      text: parts.length ? 'הקישור הועתק · כולל ההודעה והחיפושים הפעילים' : 'הקישור להודעה הנוכחית הועתק',
      icon: 'link',
    });
  }
}
