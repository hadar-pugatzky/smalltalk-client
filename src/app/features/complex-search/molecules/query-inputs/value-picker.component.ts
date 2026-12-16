import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { PickOpt } from '@features/complex-search/types/query-builder.types';

/** Molecule · multi-select value picker (senders / chats / languages) */
@Component({
  selector: 'app-value-picker',
  standalone: true,
  imports: [IconComponent, FormsModule, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './value-picker.component.scss',
  templateUrl: './value-picker.component.html',
})
export class ValuePickerComponent {
  public readonly $options = input<PickOpt[]>([], { alias: 'options' });
  public readonly $value = input<string[]>([], { alias: 'value' });
  public readonly $placeholder = input('', { alias: 'placeholder' });
  public readonly change = output<string[]>();
  public readonly $open = signal(false);
  public readonly $q = signal('');
  public readonly $sel = computed(() => this.$options().filter((o) => this.$value().includes(o.id)));
  public readonly $list = computed(() => {
    const q = this.$q().toLowerCase();
    return this.$options().filter((o) => o.label.toLowerCase().includes(q));
  });
  public toggle(id: string): void {
    const v = this.$value();
    this.change.emit(v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  }
}
