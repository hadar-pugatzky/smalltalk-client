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
  selector: 'st-app-picker',
  standalone: true,
  imports: [FormsModule, IconComponent, AvatarComponent, PortalDirective, OutsideDirective, InfSentinelComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './app-picker.component.html',
  styleUrl: './app-picker.component.scss',
})
export class AppPickerComponent implements OnDestroy {
  readonly anchor = input.required<HTMLElement>();
  readonly current = input.required<string>();
  readonly pick = output<string>();
  readonly closed = output<void>();
  r!: DOMRect;
  vw = innerWidth;
  readonly real: AppSource[] = D.apps.filter((a) => a.id !== 'all');
  readonly realIds = this.real.map((a) => a.id);
  readonly q = signal('');
  readonly sel = signal<string[]>([]);
  readonly list = computed(() => this.real.filter((a) => a.name.toLowerCase().includes(this.q().toLowerCase())));
  readonly allOn = computed(() => this.sel().length === this.real.length);
  readonly inf = new Infinite<AppSource>(
    () => this.list(),
    () => this.q(),
    12,
  );
  readonly lbl = computed(() => {
    const s = this.sel();
    return !s.length
      ? 'בחר לפחות אפליקציה אחת'
      : this.allOn()
        ? 'הצג את כל האפליקציות'
        : s.length === 1
          ? 'הצג את ' + D.appById[s[0]].name
          : 'הצג ' + s.length + ' אפליקציות יחד';
  });
  max8 = (v: number) => Math.max(8, v);
  ngOnInit(): void {
    this.r = this.anchor().getBoundingClientRect();
    const l0 = appList(this.current());
    this.sel.set(l0 === null ? this.realIds : l0);
  }
  toggle(id: string): void {
    this.sel.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }
  nUsers = (id: string) => D.subjects.filter((s: any) => s.appIds.includes(id)).length;
  apply(): void {
    this.pick.emit(this.allOn() ? 'all' : appKey(this.sel()));
    this.closed.emit();
  }
  ngOnDestroy(): void {
    this.inf.destroy();
  }
}
