import { Component, ChangeDetectionStrategy, inject, input, output, signal } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { AppPickerComponent } from '@shared/molecules/app-picker/app-picker.component';
import { AppsStore } from '@core/state/apps.store';

/** Molecule · one-app selector */
@Component({
  selector: 'app-app-select',
  standalone: true,
  imports: [IconComponent, AppStackComponent, AppPickerComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './app-select.component.scss',
  templateUrl: './app-select.component.html',
})
export class AppSelectComponent {
  public readonly appsStore = inject(AppsStore);
  public readonly $appId = input.required<string>({ alias: 'appId' });
  public readonly pick = output<string>();
  public readonly $open = signal(false);
}
