import {
  Component,
  ChangeDetectionStrategy,
  OnDestroy,
  inject,
  computed,
  untracked,
  signal,
  effect,
  HostListener,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PvInfoComponent } from './pv-info.component';
import { VIEWER_STAGES } from './viewer-stages.util';
import { AppStore } from '@core/state/app.store';
import { D, TZ } from '@core/data/corpus.db';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
import { isMediaKind, fileKindColor, fileKindIcon } from '@core/domain/file-kinds.util';
import { pvExt } from '@core/domain/file-content.util';
import { loadedAtt } from '@core/domain/history.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- the viewer shell ---------- */
@Component({
  selector: 'app-file-viewer',
  standalone: true,
  imports: [StopClickDirective, IconComponent, AvatarComponent, PvInfoComponent, ...VIEWER_STAGES],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './file-viewer.component.scss',
  templateUrl: './file-viewer.component.html',
})
export class FileViewerComponent implements OnDestroy {
  public readonly store = inject(AppStore);
  public readonly D = D;
  public readonly TZ = TZ;
  public readonly REQ = ST_REQ_ICON;
  public isMedia = isMediaKind;
  public kColor = fileKindColor;
  public kIcon = fileKindIcon;
  public ext = pvExt;
  public down: EventTarget | null = null;

  public readonly $v = computed(() => this.store.$st().viewer);
  public readonly $chat = computed<any>(() => {
    const v = this.$v();
    return v ? D.chats.find((c) => c.id === v.chatId) : null;
  });
  public readonly $items = computed<any[]>(() => {
    const v = this.$v(),
      chat = this.$chat();
    if (!v) {
      return [];
    }
    const L = untracked(loadedAtt);
    const loaded = L && chat && L.chatId === chat.id ? L.items : chat ? chat.gallery.filter((g: any) => g.msgId) : [];
    const list = [...loaded].reverse().filter((g: any) => g.kind !== 'location');
    const a = v.att;
    if (a && !list.some((g: any) => g.id === v.fileId)) {
      list.unshift({ id: v.fileId, ...a, sender: a.sender || chat?.participants[1], time: a.time || '' });
    }
    return list;
  });
  public readonly $idx = signal(0);
  public readonly $ix = computed(() => Math.min(this.$idx(), Math.max(0, this.$items().length - 1)));
  public readonly $cur = computed<any>(() => this.$items()[this.$ix()] || null);
  public readonly $day = computed(() => {
    const cur = this.$cur(),
      chat = this.$chat();
    if (!cur || !chat) {
      return '';
    }
    if (cur.day) {
      return cur.day;
    }
    const day = chat.days.find((d: any) => d.msgs.some((m: any) => m.id === cur.msgId));
    return day ? day.date : '';
  });
  public readonly $info = signal(window.innerWidth > 1150);
  public readonly $tr = signal<'off' | 'loading' | 'on'>('off');
  private _trT: any = 0;

  constructor() {
    effect(() => {
      const v = this.$v(),
        items = this.$items();
      if (!v) {
        return;
      }
      untracked(() =>
        this.$idx.set(
          Math.max(
            0,
            items.findIndex((g) => g.id === v.fileId),
          ),
        ),
      );
    });
    effect(() => {
      this.$ix();
      this.$v();
      untracked(() => {
        clearTimeout(this._trT);
        this.$tr.set('off');
      });
    });
  }

  public setIdx(i: number): void {
    this.$idx.set(Math.max(0, Math.min(this.$items().length - 1, i)));
  }
  public onTr(): void {
    if (this.$tr() === 'on') {
      this.$tr.set('off');
      return;
    }
    this.$tr.set('loading');
    this._trT = setTimeout(() => this.$tr.set('on'), 900);
  }
  public close(): void {
    this.store.dispatch({ type: 'CLOSE_VIEWER' });
  }
  public gotoMsg(cur: any): void {
    const id = this.$chat().id;
    this.close();
    this.store.dispatch({ type: 'SCROLL_TO_MSG', chatId: id, msgId: cur.msgId });
  }
  public bgClick(e: MouseEvent): void {
    const s = window.getSelection();
    if (this.down !== e.target || (s && !s.isCollapsed)) {
      return;
    }
    this.close();
  }

  @HostListener('window:keydown', ['$event'])
  public onKey(e: KeyboardEvent): void {
    if (!this.$v()) {
      return;
    }
    if (/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName) && e.key !== 'Escape') {
      return;
    }
    if (e.key === 'Escape') {
      this.close();
    } else if (e.key === 'ArrowLeft') {
      this.setIdx(this.$ix() + 1);
    } else if (e.key === 'ArrowRight') {
      this.setIdx(this.$ix() - 1);
    }
  }
  public ngOnDestroy(): void {
    clearTimeout(this._trT);
  }
}
