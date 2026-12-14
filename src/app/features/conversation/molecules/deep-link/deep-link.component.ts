import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { stCopy } from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { Chat } from '@core/models/corpus.types';

/** Molecule · deep-link bar under the conversation (the message in the centre + active searches) */
@Component({
  selector: 'st-deep-link',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div class="deeplink">
    <span class="dl-ico"
      ><svg
        st-icon
        name="link"
        [size]="16"
      ></svg
    ></span>
    <span
      class="dl-url"
      dir="ltr"
    >
      @for (p of segs(); track $index; let i = $index; let last = $last) {
        @if (last) {
          <b>/{{ p }}</b>
        } @else if (i === 0) {
          {{ p }}
        } @else {
          /{{ p }}
        }
      }
      @if (parts().length) {
        <span class="dl-q"
          >?
          @for (p of parts(); track $index; let i = $index) {
            @if (i > 0) {
              &amp;
            }
            {{ p[0] }}=<b>{{ p[2] ? p[1].slice(0, 10) + '…' : p[1] }}</b>
          }
        </span>
      }
    </span>
    <button
      class="dl-copy"
      (click)="copy()"
    >
      <svg
        st-icon
        name="copy"
        [size]="14"
      ></svg>
      העתק קישור
    </button>
  </div>`,
})
export class DeepLinkComponent {
  private store = inject(AppStore);
  readonly chat = input.required<Chat>();
  readonly s = computed(() => this.store.st());
  readonly msg = computed(() => this.s().deepLinkMsg || this.chat().days[0].msgs[0].id);
  readonly segs = computed(() => `smalltalk://${this.chat().app.id}/${this.chat().id}/${this.msg()}`.split('/'));
  readonly parts = computed(() => {
    const s = this.s(),
      parts: any[] = [];
    if (s.cxRan) {
      const m = /[#&]q=([^&]+)/.exec(location.hash || '');
      if (m) parts.push(['q', m[1], true]);
    }
    if (s.subjectId) parts.push(['u', s.subjectId]);
    if (s.usrSearch) parts.push(['us', s.usrSearch]);
    if (s.listSearch) parts.push(['ls', s.listSearch]);
    if (s.chatSearchOpen && s.chatSearch) parts.push(['cs', s.chatSearch]);
    return parts;
  });
  copy(): void {
    const s = this.s(),
      parts = this.parts();
    const qs = parts.map((p) => p[0] + '=' + (p[2] ? p[1] : encodeURIComponent(p[1]))).join('&');
    const share =
      location.origin +
      location.pathname +
      location.search +
      '#' +
      ['app=' + encodeURIComponent(s.appId), 'c=' + this.chat().id, 'm=' + this.msg()].concat(qs ? [qs] : []).join('&');
    stCopy(share);
    this.store.dispatch({
      type: 'TOAST',
      text: parts.length ? 'הקישור הועתק · כולל ההודעה והחיפושים הפעילים' : 'הקישור להודעה הנוכחית הועתק',
      icon: 'link',
    });
  }
}
