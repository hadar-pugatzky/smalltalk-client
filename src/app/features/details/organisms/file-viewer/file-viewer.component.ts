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
import { PeopleStore } from '@core/state/people.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PreviewInfoComponent } from './preview-info.component';
import { VIEWER_STAGES } from './viewer-stages.util';
import { AppStore } from '@core/state/app.store';
import { corpus } from '@core/data/corpus.db';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { REQUEST_SEND_ICON } from '@shared/consts/attachment.consts';
import { isMediaKind, fileKindColor, fileKindIcon } from '@core/domain/file-kinds.util';
import { previewExtension } from '@core/domain/file-content.util';
import { loadedAttachment } from '@core/domain/history.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/* ---------- the viewer shell ---------- */
@Component({
  selector: 'app-file-viewer',
  standalone: true,
  imports: [StopClickDirective, IconComponent, AvatarComponent, PreviewInfoComponent, ...VIEWER_STAGES],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './file-viewer.component.scss',
  templateUrl: './file-viewer.component.html',
})
export class FileViewerComponent implements OnDestroy {
  public readonly peopleStore = inject(PeopleStore);
  public readonly store = inject(AppStore);
  public readonly corpus = corpus;
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly REQUEST = REQUEST_SEND_ICON;
  public isMedia = isMediaKind;
  public kindColor = fileKindColor;
  public kindIcon = fileKindIcon;
  public extension = previewExtension;
  public down: EventTarget | null = null;

  public readonly $viewer = computed(() => this.store.$state().viewer);
  public readonly $chat = computed<any>(() => {
    const view = this.$viewer();
    return view ? corpus.chats.find((chat) => chat.id === view.chatId) : null;
  });
  public readonly $items = computed<any[]>(() => {
    const view = this.$viewer(),
      chat = this.$chat();
    if (!view) {
      return [];
    }
    const loadedState = untracked(loadedAttachment);
    const loaded =
      loadedState && chat && loadedState.chatId === chat.id
        ? loadedState.items
        : chat
          ? chat.gallery.filter((item: any) => item.msgId)
          : [];
    const list = [...loaded].reverse().filter((item: any) => item.kind !== 'location');
    const attachment = view.attachment;
    if (attachment && !list.some((item: any) => item.id === view.fileId)) {
      list.unshift({
        id: view.fileId,
        ...attachment,
        sender: attachment.sender || chat?.participants[1],
        time: attachment.time || '',
      });
    }
    return list;
  });
  public readonly $index = signal(0);
  public readonly $clampedIndex = computed(() => Math.min(this.$index(), Math.max(0, this.$items().length - 1)));
  public readonly $current = computed<any>(() => this.$items()[this.$clampedIndex()] || null);
  public readonly $day = computed(() => {
    const current = this.$current(),
      chat = this.$chat();
    if (!current || !chat) {
      return '';
    }
    if (current.day) {
      return current.day;
    }
    const day = chat.days.find((day: any) => day.msgs.some((message: any) => message.id === current.msgId));
    return day ? day.date : '';
  });
  public readonly $info = signal(window.innerWidth > 1150);
  public readonly $translation = signal<'off' | 'loading' | 'on'>('off');
  private _translationTimer: any = 0;

  constructor() {
    effect(() => {
      const view = this.$viewer(),
        items = this.$items();
      if (!view) {
        return;
      }
      untracked(() =>
        this.$index.set(
          Math.max(
            0,
            items.findIndex((item) => item.id === view.fileId),
          ),
        ),
      );
    });
    effect(() => {
      this.$clampedIndex();
      this.$viewer();
      untracked(() => {
        clearTimeout(this._translationTimer);
        this.$translation.set('off');
      });
    });
  }

  public setIndex(index: number): void {
    this.$index.set(Math.max(0, Math.min(this.$items().length - 1, index)));
  }
  public onTranslation(): void {
    if (this.$translation() === 'on') {
      this.$translation.set('off');
      return;
    }
    this.$translation.set('loading');
    this._translationTimer = setTimeout(() => this.$translation.set('on'), 900);
  }
  public close(): void {
    this.store.dispatch({ type: 'CLOSE_VIEWER' });
  }
  public gotoMessage(current: any): void {
    const id = this.$chat().id;
    this.close();
    this.store.dispatch({ type: 'SCROLL_TO_MESSAGE', chatId: id, msgId: current.msgId });
  }
  public backgroundClick(event: MouseEvent): void {
    const selection = window.getSelection();
    if (this.down !== event.target || (selection && !selection.isCollapsed)) {
      return;
    }
    this.close();
  }

  @HostListener('window:keydown', ['$event'])
  public onKey(event: KeyboardEvent): void {
    if (!this.$viewer()) {
      return;
    }
    if (/INPUT|TEXTAREA/.test((event.target as HTMLElement).tagName) && event.key !== 'Escape') {
      return;
    }
    if (event.key === 'Escape') {
      this.close();
    } else if (event.key === 'ArrowLeft') {
      this.setIndex(this.$clampedIndex() + 1);
    } else if (event.key === 'ArrowRight') {
      this.setIndex(this.$clampedIndex() - 1);
    }
  }
  public ngOnDestroy(): void {
    clearTimeout(this._translationTimer);
  }
}
