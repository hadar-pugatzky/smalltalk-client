import { Component, ChangeDetectionStrategy, input, output, signal } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { AppPickerComponent } from '@shared/molecules/app-picker/app-picker.component';
import { D } from '@core/data/corpus.db';

/** Molecule · default-app selector */
@Component({
  selector: 'app-default-app-sel',
  standalone: true,
  imports: [IconComponent, AppStackComponent, AppPickerComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './default-app-sel.component.scss',
  templateUrl: './default-app-sel.component.html',
})
export class DefaultAppSelComponent {
  public readonly D = D;
  public readonly $value = input.required<string>({ alias: 'value' });
  public readonly pick = output<string>();
  public readonly $open = signal(false);
}
