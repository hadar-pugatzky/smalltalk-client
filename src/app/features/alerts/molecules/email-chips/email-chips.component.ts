import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EMAIL_PATTERN } from '@core/consts/alert-rules.consts';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { ALERT_RULE_FORM_LABELS } from '@features/alerts/mapping/alerts.label-map';

/** Molecule · a list of email addresses, typed or picked from the known ones */
@Component({
  selector: 'app-email-chips',
  standalone: true,
  imports: [FormsModule, IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './email-chips.component.scss',
  templateUrl: './email-chips.component.html',
})
export class EmailChipsComponent {
  public readonly $emails = input<string[]>([], { alias: 'emails' });
  public readonly $suggestions = input<string[]>([], { alias: 'suggestions' });
  public readonly $label = input('', { alias: 'label' });
  public readonly emailsChange = output<string[]>();
  public readonly labels = ALERT_RULE_FORM_LABELS;
  public readonly $draft = signal('');
  public readonly $isOpen = signal(false);
  public readonly $isInvalid = signal(false);
  public readonly $matches = computed(() => {
    const draft = this.$draft().trim().toLowerCase();
    return this.$suggestions().filter((email) => email.includes(draft) && !this.$emails().includes(email));
  });

  public type(draft: string): void {
    this.$draft.set(draft);
    this.$isInvalid.set(false);
    this.$isOpen.set(true);
  }

  public add(value: string): void {
    const email = value.trim().toLowerCase();
    if (!email) {
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      this.$isInvalid.set(true);
      return;
    }
    if (!this.$emails().includes(email)) {
      this.emailsChange.emit([...this.$emails(), email]);
    }
    this.$draft.set('');
    this.$isInvalid.set(false);
  }

  /** Enter and comma add the address; they must not send the form. */
  public onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.add(this.$draft());
    }
  }

  /** An address that was typed but not confirmed counts too. */
  public leave(): void {
    if (this.$isOpen()) {
      this.$isOpen.set(false);
      this.add(this.$draft());
    }
  }

  public remove(email: string): void {
    this.emailsChange.emit(this.$emails().filter((candidate) => candidate !== email));
  }
}
