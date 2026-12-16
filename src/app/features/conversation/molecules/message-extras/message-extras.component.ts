import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { phraseTranslation } from '@core/domain/name-translate.util';
import { previewHash } from '@core/domain/file-content.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { RequestCenterComponent } from '@shared/molecules/attachment/request-center.component';

/** Molecule · special message bodies: call, poll, location, contact card, link preview */
@Component({
  selector: 'app-message-extras',
  standalone: true,
  imports: [IconComponent, AvatarComponent, RequestCenterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './message-extras.component.scss',
  templateUrl: './message-extras.component.html',
})
export class MessageExtrasComponent {
  public readonly $message = input.required<any>({ alias: 'message' });
  public readonly $translation = input(false, { alias: 'translation' });
  public readonly request = output<any>();
  public translate = (text: string) => (this.$translation() && phraseTranslation(text)) || text;
  public readonly $callLabel = computed(() => {
    const message = this.$message(),
      call = message.call,
      isOut = message.dir === 'out';
    return call.missed
      ? isOut
        ? 'אין מענה'
        : call.video
          ? 'שיחת וידאו שלא נענתה'
          : 'שיחה שלא נענתה'
      : (call.video ? 'שיחת וידאו' : 'שיחה קולית') + (isOut ? ' יוצאת' : ' נכנסת');
  });
  public readonly $pollTotal = computed(
    () => this.$message().poll.options.reduce((total: number, option: any) => total + option.votes, 0) || 1,
  );
  public readonly $pollMax = computed(() => Math.max(...this.$message().poll.options.map((option: any) => option.votes)));
  public readonly $locationState = computed(() => this.$message().location.state || 'present');
  public readonly $contactLetter = computed(() => this.$message().contact.name.replace(/[^\p{L}]/gu, '')[0]);
  public readonly $contactColor = computed(
    () => '#' + (previewHash(this.$message().contact.name) % 0xffffff).toString(16).padStart(6, '8'),
  );
}
