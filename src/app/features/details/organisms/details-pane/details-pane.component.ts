import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { D, TZ } from '@core/data/corpus.db';
import { Nick, nkOn } from '@core/domain/nickname.util';
import { stEditNick } from '@core/domain/name-menu.util';
import { buildHistory } from '@core/domain/history.util';
import { fileKindColor, fileKindIcon, isMediaKind } from '@core/domain/file-kinds.util';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { Chat } from '@core/types/corpus.types';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
import { STF } from '@features/details/consts/details-pane.consts';

/** Molecule · one gallery tile */
@Component({
  selector: 'st-gallery-cell',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` @let g = item();
    <div
      [class]="'gal-cell ' + g.state"
      (click)="pick.emit()"
      (contextmenu)="ctx.emit($event)"
    >
      @if (!media()) {
        <div class="ph pdf">
          <span
            class="pdf-ic"
            [style.background]="g.kind === 'location' ? '#e0453a' : color()"
            ><svg
              st-icon
              [name]="g.kind === 'location' ? 'location' : icon()"
              [size]="20"
            ></svg></span
          ><span class="pdf-lb">{{ lbl() }}</span>
        </div>
      } @else {
        <div class="ph">
          <svg
            st-icon
            [name]="g.kind === 'video' ? 'video' : 'image'"
            [size]="26"
          ></svg>
        </div>
      }
      @if (g.kind === 'gif') {
        <span class="gif-badge">GIF</span>
      }
      @if (g.kind === 'video') {
        <span class="vid-badge"
          ><svg
            st-icon
            name="play"
            [size]="16"
          ></svg
        ></span>
      }
      @if (g.state === 'requestable') {
        <button
          class="rq-ic gc-req"
          [attr.data-tip]="g.kind === 'location' ? 'בקש מיקום' : 'בקש קובץ'"
          (click)="$event.stopPropagation(); request.emit()"
        >
          <svg
            st-icon
            [name]="REQ"
            [size]="16"
          ></svg>
        </button>
      }
      @if (g.state === 'unavailable') {
        <span class="gc-tip">לא ניתן לבקש את קובץ זה</span>
      }
      <div class="cap">{{ g.name }}</div>
    </div>`,
})
export class GalleryCellComponent {
  readonly item = input.required<any>();
  readonly pick = output<void>();
  readonly request = output<void>();
  readonly ctx = output<MouseEvent>();
  readonly REQ = ST_REQ_ICON;
  readonly media = computed(() => isMediaKind(this.item().kind));
  readonly color = computed(() => fileKindColor(this.item().kind));
  readonly icon = computed(() => fileKindIcon(this.item().kind));
  readonly lbl = computed(() => {
    const g = this.item();
    return g.kind === 'location' ? 'מיקום' : g.kind === 'audio' ? (g.voice ? 'הקלטה' : 'אודיו') : g.kind.toUpperCase();
  });
}

/** Organism · chat details: hero, nickname field, media / files gallery (by availability), participants */
@Component({
  selector: 'st-details-pane',
  standalone: true,
  imports: [IconComponent, AvatarComponent, PersonNameComponent, GalleryCellComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  templateUrl: './details-pane.component.html',
})
export class DetailsPaneComponent {
  readonly store = inject(AppStore);
  readonly chat = input.required<Chat>();
  readonly fileContext = output<{ e: MouseEvent; g: any }>();
  readonly D = D;
  readonly TZ = TZ;
  readonly STF = STF;
  readonly REQ = ST_REQ_ICON;
  readonly N = Nick;
  readonly tab = signal<'all' | 'gallery' | 'files'>('all');
  readonly stf = signal('all');
  readonly wide = computed(() => this.store.st().detailsWide);

  readonly locs = computed(() => {
    const o: any[] = [];
    this.chat().days.forEach((dd) =>
      dd.msgs.forEach((m: any) => {
        if (m.loc)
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
      }),
    );
    return o;
  });
  readonly hist = computed(() =>
    buildHistory(this.chat(), 380)
      .filter((x) => x.m.attach && !x.m.attach._extra)
      .map(({ m, day }) => ({ id: m.id + '-f', msgId: m.id, ...m.attach, sender: m.sender, time: m.t, day })),
  );
  private inGal = (g: any) => isMediaKind(g.kind) || g.kind === 'pdf';
  readonly galAll = computed(() => [...[...(this.chat().gallery || [])].reverse(), ...[...this.hist()].reverse()]);
  readonly mediaAll = computed(() => this.galAll().filter(this.inGal));
  readonly filesAll = computed(() => [...this.galAll().filter((g) => !this.inGal(g)), ...this.locs()]);
  readonly everything = computed(() => [...[...this.locs()].reverse(), ...this.galAll()]);
  readonly pool = computed(() =>
    this.tab() === 'gallery' ? this.mediaAll() : this.tab() === 'files' ? this.filesAll() : this.everything(),
  );
  cnt = (s: string) => this.pool().filter((g) => s === 'all' || g.state === s).length;
  private byState = (g: any) => this.stf() === 'all' || g.state === this.stf();
  readonly media = computed(() => (this.tab() === 'all' ? this.everything() : this.mediaAll()).filter(this.byState));
  readonly mediaShown = computed(() => (this.wide() ? this.media() : this.media().slice(0, 6)));
  readonly files = computed(() => this.filesAll().filter(this.byState));
  readonly emptyMsg = computed(() => {
    const t = this.tab(),
      all = this.stf() === 'all';
    if (t === 'all') return all ? 'אין מדיה או קבצים' : 'אין פריטים במצב זה';
    return t === 'files' ? (all ? 'אין קבצים' : 'אין קבצים במצב זה') : all ? 'אין מדיה' : 'אין מדיה במצב זה';
  });

  readonly peer = computed(() => Nick.dmPeer(this.chat()));
  peerNk(): boolean {
    Nick.version();
    const pe = this.peer();
    return !!pe && nkOn(pe) && Nick.show;
  }
  rec() {
    Nick.version();
    const pe = this.peer();
    return pe ? Nick.rec(pe) : null;
  }
  readonly allParts = computed<any[]>(() => {
    const c = this.chat(),
      parts = c.participants.map((id) => D.P[id]);
    const left = ((c as any).left || [])
      .map((id: string) => D.P[id])
      .filter((p: any) => p && !c.participants.includes(p.id));
    return [...parts, ...left].filter(Boolean);
  });
  partOrig(id: string): string {
    Nick.version();
    return nkOn(id) && Nick.show ? Nick.orig(id) + ' · ' : '';
  }

  reqFile(g: any): void {
    this.store.dispatch({ type: 'REQUEST_FILE', name: g.name });
  }
  openFile(g: any): void {
    if (g.kind === 'location' || g.state !== 'present')
      this.store.dispatch({ type: 'SCROLL_TO_MSG', chatId: this.chat().id, msgId: g.msgId });
    else this.store.dispatch({ type: 'OPEN_VIEWER', chatId: this.chat().id, fileId: g.id, att: g });
  }
  editNick(el: Element): void {
    stEditNick(this.peer()!, el);
  }
  firstName = (id: string) => ((D.P[id] as any)?.name || '').split(' ')[0];
  fColor = (g: any) => (g.kind === 'location' ? '#e0453a' : fileKindColor(g.kind));
  fIcon = (g: any) => (g.kind === 'location' ? 'location' : fileKindIcon(g.kind));
}
