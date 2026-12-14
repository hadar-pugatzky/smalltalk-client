import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { PickOpt } from '@features/search/types/query-builder.types';

/** Molecule · multi-select value picker (senders / chats / languages) */
@Component({
  selector: 'st-value-picker',
  standalone: true,
  imports: [IconComponent, FormsModule, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './value-picker.component.scss',
  templateUrl: './value-picker.component.html',
})
export class ValuePickerComponent {
  readonly options = input<PickOpt[]>([]);
  readonly value = input<string[]>([]);
  readonly placeholder = input('');
  readonly change = output<string[]>();
  readonly open = signal(false);
  readonly q = signal('');
  readonly sel = computed(() => this.options().filter((o) => this.value().includes(o.id)));
  readonly list = computed(() => {
    const q = this.q().toLowerCase();
    return this.options().filter((o) => o.label.toLowerCase().includes(q));
  });
  toggle(id: string): void {
    const v = this.value();
    this.change.emit(v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  }
}
