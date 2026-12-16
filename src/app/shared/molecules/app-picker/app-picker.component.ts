import { ChangeDetectionStrategy, Component, OnDestroy, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { D, appKey, appList } from '@core/data/corpus.db';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { InfSentinelComponent, Infinite } from '../infinite/infinite-scroll.component';
import { AppSource } from '@core/types/corpus.types';

/** Molecule · multi-select app scope dropdown */
@Component({
  selector: 'app-app-picker',
  standalone: true,
  imports: [FormsModule, IconComponent, AvatarComponent, PortalDirective, OutsideDirective, InfSentinelComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './app-picker.component.html',
  styleUrl: './app-picker.component.scss',
})
export class AppPickerComponent implements OnDestroy {
  public readonly $anchor = input.required<HTMLElement>({ alias: 'anchor' });
  public readonly $current = input.required<string>({ alias: 'current' });
  public readonly pick = output<string>();
  public readonly closed = output<void>();
  public r!: DOMRect;
  public vw = innerWidth;
  public readonly real: AppSource[] = D.apps.filter((a) => a.id !== 'all');
  public readonly realIds = this.real.map((a) => a.id);
  public readonly $q = signal('');
  public readonly $sel = signal<string[]>([]);
  public readonly $list = computed(() =>
    this.real.filter((a) => a.name.toLowerCase().includes(this.$q().toLowerCase())),
  );
  public readonly $allOn = computed(() => this.$sel().length === this.real.length);
  public readonly inf = new Infinite<AppSource>(
    () => this.$list(),
    () => this.$q(),
    12,
  );
  public readonly $lbl = computed(() => {
    const s = this.$sel();
    return !s.length
      ? 'בחר לפחות אפליקציה אחת'
      : this.$allOn()
        ? 'הצג את כל האפליקציות'
        : s.length === 1
          ? 'הצג את ' + D.appById[s[0]].name
          : 'הצג ' + s.length + ' אפליקציות יחד';
  });
  public max8 = (v: number) => Math.max(8, v);
  public ngOnInit(): void {
    this.r = this.$anchor().getBoundingClientRect();
    const l0 = appList(this.$current());
    this.$sel.set(l0 === null ? this.realIds : l0);
  }
  public toggle(id: string): void {
    this.$sel.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }
  public nUsers = (id: string) => D.subjects.filter((s: any) => s.appIds.includes(id)).length;
  public apply(): void {
    this.pick.emit(this.$allOn() ? 'all' : appKey(this.$sel()));
    this.closed.emit();
  }
  public ngOnDestroy(): void {
    this.inf.destroy();
  }
}
