import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { phraseTr } from '@core/domain/name-translate.util';
import { pvHash } from '@core/domain/file-content.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { ReqCenterComponent } from '@shared/molecules/attachment/req-center.component';

/** Molecule · special message bodies: call, poll, location, contact card, link preview */
@Component({
  selector: 'st-msg-extras',
  standalone: true,
  imports: [IconComponent, AvatarComponent, ReqCenterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './msg-extras.component.scss',
  templateUrl: './msg-extras.component.html',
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
