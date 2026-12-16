import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SwitchComponent } from './switch.component';
import { DefaultAppSelComponent } from './default-app-sel.component';
import { SearchesSectionComponent } from './searches-section.component';
import { AppStore } from '@core/state/app.store';
import { D, tzLabel, TZ } from '@core/data/corpus.db';
import { Nick } from '@core/domain/nickname.util';
import { KEYS } from '@core/consts/profile.consts';
import { SS_OPTS } from '@core/consts/smart-summary.consts';
import { ssSpan } from '@core/domain/smart-summary.util';

/** Page · profile & settings */
@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [FormsModule, SwitchComponent, DefaultAppSelComponent, SearchesSectionComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './profile-page.component.scss',
  templateUrl: './profile-page.component.html',
})
export class ProfilePageComponent {
  public readonly store = inject(AppStore);
  public readonly D = D;
  public readonly N = Nick;
  public readonly KEYS = KEYS;
  public readonly SS_OPTS = SS_OPTS;
  public tzLabel = tzLabel;
  public ssSpan = ssSpan;
  public abs = Math.abs;
  public max = Math.max;
  public min = Math.min;
  public readonly $clock = computed(() => {
    this.store.$st().tz;
    return TZ('14:05');
  });
  public setZone(id: string): void {
    const z = D.zones.find((x) => x.id === id);
    if (z) {
      this.store.dispatch({ type: 'SET_TZ', tz: { mode: 'zone', zone: z.id, offset: z.utc } });
    }
  }
  public setUtc(offset: number): void {
    this.store.dispatch({ type: 'SET_TZ', tz: { mode: 'utc', zone: null, offset } });
  }
  public toggleUtc(v: boolean): void {
    const tz = this.store.$st().tz;
    if (v) {
      this.setUtc(tz.offset);
    } else {
      const z = D.zones.find((x) => x.utc === tz.offset) || D.zones[0];
      this.store.dispatch({ type: 'SET_TZ', tz: { mode: 'zone', zone: z.id, offset: z.utc } });
    }
  }
}
