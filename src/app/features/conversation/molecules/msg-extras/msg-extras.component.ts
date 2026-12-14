import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { phraseTr } from '@core/domain/name-translate.util';
import { pvHash } from '@core/domain/file-content.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { ReqCenterComponent } from '@shared/molecules/attachment/attachment.components';

/** Molecule · special message bodies: call, poll, location, contact card, link preview */
@Component({
  selector: 'st-msg-extras',
  standalone: true,
  imports: [IconComponent, AvatarComponent, ReqCenterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` @let m = msg();
    @if (m.call) {
      <div class="call-att">
        <span
          class="cico"
          [class.missed]="m.call.missed"
          ><svg
            st-icon
            [name]="m.call.video ? 'video' : 'phone'"
            [size]="20"
          ></svg
        ></span>
        <div>
          <div class="ct">{{ callLbl() }}</div>
          <div class="cs">{{ m.call.missed ? 'לא נענתה' : m.call.dur }}</div>
        </div>
      </div>
    } @else if (m.poll) {
      <div class="poll-att">
        <div class="pq">
          <svg
            st-icon
            name="poll"
            [size]="16"
          ></svg>
          <span dir="auto">{{ T(m.poll.q) }}</span>
        </div>
        @for (o of m.poll.opts; track $index) {
          <div
            class="po"
            [class.top]="o.n === pollMax()"
          >
            <div class="pl">
              <span dir="auto">{{ T(o.t) }}</span><b>{{ o.n }}</b>
            </div>
            <div class="pb"><i [style.width]="(o.n / pollTot()) * 100 + '%'"></i></div>
          </div>
        }
        <div class="pf">{{ pollTot() }} הצבעות · סקר</div>
      </div>
    } @else if (m.loc) {
      <div [class]="'loc-att' + (locState() !== 'present' ? ' off rq-' + locState() : '')">
        <div class="lmap">
          <span class="lpin"
            ><svg
              st-icon
              name="location"
              [size]="30"
            ></svg
          ></span>
          @if (m.loc.live) {
            <span class="llive">מיקום חי · 15 דק׳</span>
          }
          @if (locState() !== 'present') {
            <st-req-center
              [state]="locState()"
              what="מיקום"
              (request)="request.emit({ kind: 'location', name: m.loc.name })"
            />
          }
        </div>
        <div class="lmeta">
          <div
            class="ln"
            dir="auto"
          >
            {{ T(m.loc.name) }}
          </div>
          <div
            class="la"
            dir="auto"
          >
            {{ T(m.loc.addr) }}
          </div>
        </div>
      </div>
    } @else if (m.contact) {
      <div class="ct-att">
        <div class="ctr">
          <div
            st-avatar
            [name]="m.contact.name"
            [letter]="ctLetter()"
            [color]="ctColor()"
            [size]="42"
          ></div>
          <div>
            <div
              class="cn"
              dir="auto"
            >
              {{ m.contact.name }}
            </div>
            <div class="cp">{{ m.contact.phone }}</div>
          </div>
        </div>
        <div class="cta">כרטיס איש קשר</div>
      </div>
    } @else if (m.link) {
      <a
        class="link-att"
        href="#"
        (click)="$event.preventDefault()"
        ><div class="lthumb">
          <svg
            st-icon
            name="link"
            [size]="22"
          ></svg>
        </div>
        <div class="lm">
          <div class="ls">{{ m.link.site }}</div>
          <div
            class="lt"
            dir="auto"
          >
            {{ m.link.title }}
          </div>
          <div
            class="ld"
            dir="auto"
          >
            {{ m.link.desc }}
          </div>
          <div class="lu">{{ m.link.url }}</div>
        </div></a
      >
    }`,
})
export class MsgExtrasComponent {
  readonly msg = input.required<any>();
  readonly tr = input(false);
  readonly request = output<any>();
  T = (s: string) => (this.tr() && phraseTr(s)) || s;
  readonly callLbl = computed(() => {
    const m = this.msg(),
      c = m.call,
      out = m.dir === 'out';
    return c.missed
      ? out
        ? 'אין מענה'
        : c.video
          ? 'שיחת וידאו שלא נענתה'
          : 'שיחה שלא נענתה'
      : (c.video ? 'שיחת וידאו' : 'שיחה קולית') + (out ? ' יוצאת' : ' נכנסת');
  });
  readonly pollTot = computed(() => this.msg().poll.opts.reduce((a: number, o: any) => a + o.n, 0) || 1);
  readonly pollMax = computed(() => Math.max(...this.msg().poll.opts.map((o: any) => o.n)));
  readonly locState = computed(() => this.msg().loc.state || 'present');
  readonly ctLetter = computed(() => this.msg().contact.name.replace(/[^\p{L}]/gu, '')[0]);
  readonly ctColor = computed(() => '#' + (pvHash(this.msg().contact.name) % 0xffffff).toString(16).padStart(6, '8'));
}
