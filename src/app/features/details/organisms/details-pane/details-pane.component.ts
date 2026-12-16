import { Component, ChangeDetectionStrategy, inject, input, output, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { GalleryCellComponent } from './gallery-cell.component';
import { AppStore } from '@core/state/app.store';
import { Chat } from '@core/types/corpus.types';
import { D, TZ } from '@core/data/corpus.db';
import { STF } from '@features/details/consts/details-pane.consts';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
import { Nick, nkOn } from '@core/domain/nickname.util';
import { buildHistory } from '@core/domain/history.util';
import { isMediaKind, fileKindColor, fileKindIcon } from '@core/domain/file-kinds.util';
import { stEditNick } from '@core/domain/name-menu.util';

/** Organism · chat details: hero, nickname field, media / files gallery (by availability), participants */
@Component({
  selector: 'app-details-pane',
  standalone: true,
  imports: [IconComponent, AvatarComponent, PersonNameComponent, GalleryCellComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './details-pane.component.scss',
  templateUrl: './details-pane.component.html',
})
export class DetailsPaneComponent {
  public readonly store = inject(AppStore);
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly fileContext = output<{ e: MouseEvent; g: any }>();
  public readonly D = D;
  public readonly TZ = TZ;
  public readonly STF = STF;
  public readonly REQ = ST_REQ_ICON;
  public readonly N = Nick;
  public readonly $tab = signal<'all' | 'gallery' | 'files'>('all');
  public readonly $stf = signal('all');
  public readonly $wide = computed(() => this.store.$st().detailsWide);

  public readonly $locs = computed(() => {
    const o: any[] = [];
    this.$chat().days.forEach((dd) =>
      dd.msgs.forEach((m: any) => {
        if (m.loc) {
          o.push({
            id: m.id + '-loc',
            msgId: m.id,
            kind: 'location',
            name: m.loc.name,
            size: m.loc.addr,
            state: m.loc.state || 'present',
            sender: m.sender,
            time: m.t,
          });
        }
      }),
    );
    return o;
  });
  public readonly $hist = computed(() =>
    buildHistory(this.$chat(), 380)
      .filter((x) => x.m.attach && !x.m.attach._extra)
      .map(({ m, day }) => ({ id: m.id + '-f', msgId: m.id, ...m.attach, sender: m.sender, time: m.t, day })),
  );
  private _inGal = (g: any) => isMediaKind(g.kind) || g.kind === 'pdf';
  public readonly $galAll = computed(() => [
    ...[...(this.$chat().gallery || [])].reverse(),
    ...[...this.$hist()].reverse(),
  ]);
  public readonly $mediaAll = computed(() => this.$galAll().filter(this._inGal));
  public readonly $filesAll = computed(() => [...this.$galAll().filter((g) => !this._inGal(g)), ...this.$locs()]);
  public readonly $everything = computed(() => [...[...this.$locs()].reverse(), ...this.$galAll()]);
  public readonly $pool = computed(() =>
    this.$tab() === 'gallery' ? this.$mediaAll() : this.$tab() === 'files' ? this.$filesAll() : this.$everything(),
  );
  public cnt = (s: string) => this.$pool().filter((g) => s === 'all' || g.state === s).length;
  private _byState = (g: any) => this.$stf() === 'all' || g.state === this.$stf();
  public readonly $media = computed(() =>
    (this.$tab() === 'all' ? this.$everything() : this.$mediaAll()).filter(this._byState),
  );
  public readonly $mediaShown = computed(() => (this.$wide() ? this.$media() : this.$media().slice(0, 6)));
  public readonly $files = computed(() => this.$filesAll().filter(this._byState));
  public readonly $emptyMsg = computed(() => {
    const t = this.$tab(),
      isAll = this.$stf() === 'all';
    if (t === 'all') {
      return isAll ? 'אין מדיה או קבצים' : 'אין פריטים במצב זה';
    }
    return t === 'files' ? (isAll ? 'אין קבצים' : 'אין קבצים במצב זה') : isAll ? 'אין מדיה' : 'אין מדיה במצב זה';
  });

  public readonly $peer = computed(() => Nick.dmPeer(this.$chat()));
  public peerNk(): boolean {
    Nick.version();
    const pe = this.$peer();
    return !!pe && nkOn(pe) && Nick.show;
  }
  public rec() {
    Nick.version();
    const pe = this.$peer();
    return pe ? Nick.rec(pe) : null;
  }
  public readonly $allParts = computed<any[]>(() => {
    const c = this.$chat(),
      parts = c.participants.map((id) => D.P[id]);
    const left = ((c as any).left || [])
      .map((id: string) => D.P[id])
      .filter((p: any) => p && !c.participants.includes(p.id));
    return [...parts, ...left].filter(Boolean);
  });
  public partOrig(id: string): string {
    Nick.version();
    return nkOn(id) && Nick.show ? Nick.orig(id) + ' · ' : '';
  }

  public reqFile(g: any): void {
    this.store.dispatch({ type: 'REQUEST_FILE', name: g.name });
  }
  public openFile(g: any): void {
    if (g.kind === 'location' || g.state !== 'present') {
      this.store.dispatch({ type: 'SCROLL_TO_MSG', chatId: this.$chat().id, msgId: g.msgId });
    } else {
      this.store.dispatch({ type: 'OPEN_VIEWER', chatId: this.$chat().id, fileId: g.id, att: g });
    }
  }
  public editNick(el: Element): void {
    stEditNick(this.$peer()!, el);
  }
  public firstName = (id: string) => ((D.P[id] as any)?.name || '').split(' ')[0];
  public fColor = (g: any) => (g.kind === 'location' ? '#e0453a' : fileKindColor(g.kind));
  public fIcon = (g: any) => (g.kind === 'location' ? 'location' : fileKindIcon(g.kind));
}
