import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { phraseTr } from '@core/domain/name-translate.util';
import { pvHash } from '@core/domain/file-content.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { ReqCenterComponent } from '@shared/molecules/attachment/req-center.component';

/** Molecule · special message bodies: call, poll, location, contact card, link preview */
@Component({
  selector: 'app-msg-extras',
  standalone: true,
  imports: [IconComponent, AvatarComponent, ReqCenterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './msg-extras.component.scss',
  templateUrl: './msg-extras.component.html',
})
export class MsgExtrasComponent {
  public readonly $msg = input.required<any>({ alias: 'msg' });
  public readonly $tr = input(false, { alias: 'tr' });
  public readonly request = output<any>();
  public T = (s: string) => (this.$tr() && phraseTr(s)) || s;
  public readonly $callLbl = computed(() => {
    const m = this.$msg(),
      c = m.call,
      isOut = m.dir === 'out';
    return c.missed
      ? isOut
        ? 'אין מענה'
        : c.video
          ? 'שיחת וידאו שלא נענתה'
          : 'שיחה שלא נענתה'
      : (c.video ? 'שיחת וידאו' : 'שיחה קולית') + (isOut ? ' יוצאת' : ' נכנסת');
  });
  public readonly $pollTot = computed(() => this.$msg().poll.opts.reduce((a: number, o: any) => a + o.n, 0) || 1);
  public readonly $pollMax = computed(() => Math.max(...this.$msg().poll.opts.map((o: any) => o.n)));
  public readonly $locState = computed(() => this.$msg().loc.state || 'present');
  public readonly $ctLetter = computed(() => this.$msg().contact.name.replace(/[^\p{L}]/gu, '')[0]);
  public readonly $ctColor = computed(
    () => '#' + (pvHash(this.$msg().contact.name) % 0xffffff).toString(16).padStart(6, '8'),
  );
}
