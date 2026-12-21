import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { chatTimeLabel } from '@core/domain/day-label.util';
import { describe } from '@core/domain/message-description.util';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { Alert, AlertMatch } from '@core/types/alerts.types';
import { ChatSummary, Person } from '@core/types/chat.types';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightOrComponent } from '@shared/atoms/highlight/highlight-or.component';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { ALERTS_LABELS } from '@features/alerts/mapping/alerts.label-map';

/** Molecule · one alert: seen tick, the alert's name, who sent the message, the app, the chat, the message and the time */
@Component({
  selector: 'app-alert-row',
  standalone: true,
  imports: [
    AppStackComponent,
    AvatarComponent,
    HighlightOrComponent,
    IconComponent,
    SkeletonComponent,
    PersonNameComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './alert-row.component.scss',
  templateUrl: './alert-row.component.html',
})
export class AlertRowComponent {
  public readonly $alert = input.required<Alert>({ alias: 'alert' });
  /** `undefined` while it is looked for, `null` when it was not found */
  public readonly $match = input<AlertMatch | null | undefined>(undefined, { alias: 'match' });
  public readonly $sender = input<Person | undefined>(undefined, { alias: 'sender' });
  public readonly $chat = input<ChatSummary | undefined>(undefined, { alias: 'chat' });
  public readonly $isSelected = input(false, { alias: 'isSelected' });
  /** the list mixes alerts, so the row says which one it is */
  public readonly $isNamed = input(false, { alias: 'isNamed' });
  public readonly picked = output<void>();
  public readonly seenToggled = output<void>();
  public readonly labels = ALERTS_LABELS;
  public readonly $text = computed(() => {
    const match = this.$match();
    return match ? describe(match.message) : '';
  });
  public readonly $faceName = computed(() => this.$sender()?.name ?? this.$chat()?.title ?? '');
  /** not a computed: the label moves on with the clock and the chosen time zone */
  public time(): string {
    return TIME_ZONE(chatTimeLabel(Date.parse(this.$alert().createdAt)));
  }
}
