import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { PickOption } from '@features/complex-search/types/query-builder.types';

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
  public readonly $options = input<PickOption[]>([], { alias: 'options' });
  public readonly $value = input<string[]>([], { alias: 'value' });
  public readonly $placeholder = input('', { alias: 'placeholder' });
  public readonly valuesChange = output<string[]>();
  public readonly $open = signal(false);
  public readonly $searchTerm = signal('');
  public readonly $selection = computed(() => this.$options().filter((option) => this.$value().includes(option.id)));
  public readonly $list = computed(() => {
    const searchTerm = this.$searchTerm().toLowerCase();
    return this.$options().filter((option) => option.label.toLowerCase().includes(searchTerm));
  });
  public toggle(id: string): void {
    const value = this.$value();
    this.valuesChange.emit(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  }
}
