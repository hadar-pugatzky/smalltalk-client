import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { pvLang, pvDir, pvT, pvRand, pvHash, pvPick, pvFmt } from '@core/domain/file-content.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- text / log ---------- */
@Component({
  selector: 'app-pv-text-stage',
  imports: [StopClickDirective],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './pv-text-stage.component.scss',
  templateUrl: './pv-text-stage.component.html',
})
export class PvTextStageComponent {
  public readonly $att = input.required<any>({ alias: 'att' });
  public readonly $lang = computed(() => pvLang(this.$att().name));
  public readonly $dir = computed(() => pvDir(this.$lang()));
  public readonly $log = computed(() => /\.log$/i.test(this.$att().name));
  public readonly $lines = computed<string[]>(() => {
    const name = this.$att().name,
      T = pvT(this.$lang()),
      r = pvRand(pvHash(name));
    if (/\.log$/i.test(name)) {
      const ev = [
        'Starting deployment pipeline #4471',
        'Running database migrations',
        'Acquiring migration lock',
        'Timeout waiting for lock after 30000ms',
        'Retrying (attempt 2/5)',
        'Health check failed: /api/status 503',
        'Disk usage at 97% on /var/log',
        'Connection pool exhausted (max=50)',
        'Rolling back to release 1.4.1',
        'Deployment finished with errors',
      ];
      return Array.from({ length: 60 }, (_, i) => {
        const lv = pvPick(r, ['INFO', 'INFO', 'INFO', 'WARN', 'ERROR']);
        return `2024-09-12T03:${String(10 + Math.floor(i / 3)).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}.${String(Math.floor(r() * 999)).padStart(3, '0')}Z  ${lv.padEnd(5)}  [${pvPick(r, ['deploy', 'db', 'api', 'worker'])}] ${pvPick(r, ev)}`;
      });
    }
    if (/קניות|list|shopping/i.test(name)) {
      return T.list.map((x: string) => '☐ ' + x);
    }
    if (/תמלול|transcript/i.test(name)) {
      return T.trans.map(
        (x: any, i: number) => `[${pvFmt(i * 11)}] ${i % 2 ? 'דובר ב׳' : 'דובר א׳'}: ${Array.isArray(x) ? x[0] : x}`,
      );
    }
    return T.para.concat(T.para.slice(0, 3));
  });
}
