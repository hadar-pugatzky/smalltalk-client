import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SwitchComponent } from '@shared/atoms/switch/switch.component';
import { AppSelectComponent } from '@shared/molecules/app-select/app-select.component';
import { SearchesSectionComponent } from './searches-section.component';
import { AppStore } from '@core/state/app.store';
import { TIME_ZONES } from '@core/consts/time-zones.consts';
import { timeZoneLabel, TIME_ZONE } from '@core/domain/time-zone.util';
import { Nickname } from '@core/domain/nickname.util';
import { KEYS } from '@core/consts/profile.consts';
import { SMART_SUMMARY_OPTIONS } from '@core/consts/smart-summary.consts';
import { smartSummarySpan } from '@core/domain/smart-summary.util';

/** Page · profile & settings */
@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [FormsModule, SwitchComponent, AppSelectComponent, SearchesSectionComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './profile-page.component.scss',
  templateUrl: './profile-page.component.html',
})
export class ProfilePageComponent {
  public readonly store = inject(AppStore);
  public readonly zones = TIME_ZONES;
  public readonly nickname = Nickname;
  public readonly KEYS = KEYS;
  public readonly SMART_SUMMARY_OPTIONS = SMART_SUMMARY_OPTIONS;
  public timeZoneLabel = timeZoneLabel;
  public smartSummarySpan = smartSummarySpan;
  public abs = Math.abs;
  public max = Math.max;
  public min = Math.min;
  public readonly $clock = computed(() => {
    this.store.$state().timeZone;
    return TIME_ZONE('14:05');
  });
  public setZone(id: string): void {
    const zone = TIME_ZONES.find((candidate) => candidate.id === id);
    if (zone) {
      this.store.dispatch({ type: 'SET_TIME_ZONE', timeZone: { mode: 'zone', zone: zone.id, offset: zone.utcOffset } });
    }
  }
  public setUtc(offset: number): void {
    this.store.dispatch({ type: 'SET_TIME_ZONE', timeZone: { mode: 'utc', zone: null, offset } });
  }
  public toggleUtc(isUtc: boolean): void {
    const timeZone = this.store.$state().timeZone;
    if (isUtc) {
      this.setUtc(timeZone.offset);
    } else {
      const zone = TIME_ZONES.find((candidate) => candidate.utcOffset === timeZone.offset) || TIME_ZONES[0];
      this.store.dispatch({ type: 'SET_TIME_ZONE', timeZone: { mode: 'zone', zone: zone.id, offset: zone.utcOffset } });
    }
  }
}
