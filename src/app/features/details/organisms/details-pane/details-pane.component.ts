import { Component, ChangeDetectionStrategy, inject, input, output, signal, computed } from '@angular/core';
import { PeopleStore } from '@core/state/people.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { GalleryCellComponent } from './gallery-cell.component';
import { AppStore } from '@core/state/app.store';
import { Chat } from '@core/types/chat.types';
import { corpus } from '@core/data/corpus.db';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { STATE_FILTER } from '@features/details/consts/details-pane.consts';
import { REQUEST_SEND_ICON } from '@shared/consts/attachment.consts';
import { Nickname, nicknameOn } from '@core/domain/nickname.util';
import { buildHistory } from '@core/domain/history.util';
import { isMediaKind, fileKindColor, fileKindIcon } from '@core/domain/file-kinds.util';
import { openNicknameEditor } from '@core/domain/name-menu.util';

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
  public readonly peopleStore = inject(PeopleStore);
  public readonly store = inject(AppStore);
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly fileContext = output<{ event: MouseEvent; galleryItem: any }>();
  public readonly corpus = corpus;
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly STATE_FILTER = STATE_FILTER;
  public readonly REQUEST = REQUEST_SEND_ICON;
  public readonly nickname = Nickname;
  public readonly $tab = signal<'all' | 'gallery' | 'files'>('all');
  public readonly $stateFilter = signal('all');
  public readonly $wide = computed(() => this.store.$state().detailsWide);

  public readonly $locations = computed(() => {
    const items: any[] = [];
    this.$chat().days.forEach((chatDay) =>
      chatDay.msgs.forEach((message: any) => {
        if (message.location) {
          items.push({
            id: message.id + '-loc',
            msgId: message.id,
            kind: 'location',
            name: message.location.name,
            size: message.location.address,
            state: message.location.state || 'present',
            sender: message.sender,
            time: message.t,
          });
        }
      }),
    );
    return items;
  });
  public readonly $history = computed(() =>
    buildHistory(this.$chat(), 380)
      .filter((entry) => entry.message.attach && !entry.message.attach._extra)
      .map(({ message, day }) => ({
        id: message.id + '-f',
        msgId: message.id,
        ...message.attach,
        sender: message.sender,
        time: message.t,
        day,
      })),
  );
  private _inGallery = (item: any) => isMediaKind(item.kind) || item.kind === 'pdf';
  public readonly $galleryAll = computed(() => [
    ...[...(this.$chat().gallery || [])].reverse(),
    ...[...this.$history()].reverse(),
  ]);
  public readonly $mediaAll = computed(() => this.$galleryAll().filter(this._inGallery));
  public readonly $filesAll = computed(() => [
    ...this.$galleryAll().filter((item) => !this._inGallery(item)),
    ...this.$locations(),
  ]);
  public readonly $everything = computed(() => [...[...this.$locations()].reverse(), ...this.$galleryAll()]);
  public readonly $pool = computed(() =>
    this.$tab() === 'gallery' ? this.$mediaAll() : this.$tab() === 'files' ? this.$filesAll() : this.$everything(),
  );
  public count = (state: string) => this.$pool().filter((item) => state === 'all' || item.state === state).length;
  private _byState = (item: any) => this.$stateFilter() === 'all' || item.state === this.$stateFilter();
  public readonly $media = computed(() =>
    (this.$tab() === 'all' ? this.$everything() : this.$mediaAll()).filter(this._byState),
  );
  public readonly $mediaShown = computed(() => (this.$wide() ? this.$media() : this.$media().slice(0, 6)));
  public readonly $files = computed(() => this.$filesAll().filter(this._byState));
  public readonly $emptyMessage = computed(() => {
    const tab = this.$tab(),
      isAll = this.$stateFilter() === 'all';
    if (tab === 'all') {
      return isAll ? 'אין מדיה או קבצים' : 'אין פריטים במצב זה';
    }
    return tab === 'files' ? (isAll ? 'אין קבצים' : 'אין קבצים במצב זה') : isAll ? 'אין מדיה' : 'אין מדיה במצב זה';
  });

  public readonly $peerId = computed(() => Nickname.dmPeer(this.$chat()));
  public peerNickname(): boolean {
    Nickname.version();
    const peerId = this.$peerId();
    return !!peerId && nicknameOn(peerId) && Nickname.show;
  }
  public record() {
    Nickname.version();
    const peerId = this.$peerId();
    return peerId ? Nickname.record(peerId) : null;
  }
  public readonly $allParts = computed<any[]>(() => {
    const chat = this.$chat(),
      parts = chat.participants.map((id) => this.peopleStore.person(id));
    const left = ((chat as any).left || [])
      .map((id: string) => this.peopleStore.person(id))
      .filter((person: any) => person && !chat.participants.includes(person.id));
    return [...parts, ...left].filter(Boolean);
  });
  public partOriginal(id: string): string {
    Nickname.version();
    return nicknameOn(id) && Nickname.show ? Nickname.originalName(id) + ' · ' : '';
  }

  public requestFile(item: any): void {
    this.store.dispatch({ type: 'REQUEST_FILE', name: item.name });
  }
  public openFile(item: any): void {
    if (item.kind === 'location' || item.state !== 'present') {
      this.store.dispatch({ type: 'SCROLL_TO_MESSAGE', chatId: this.$chat().id, msgId: item.msgId });
    } else {
      this.store.dispatch({ type: 'OPEN_VIEWER', chatId: this.$chat().id, fileId: item.id, attachment: item });
    }
  }
  public editNickname(element: Element): void {
    openNicknameEditor(this.$peerId()!, element);
  }
  public firstName = (id: string) => ((this.peopleStore.person(id) as any)?.name || '').split(' ')[0];
  public fileColor = (item: any) => (item.kind === 'location' ? '#e0453a' : fileKindColor(item.kind));
  public fileIcon = (item: any) => (item.kind === 'location' ? 'location' : fileKindIcon(item.kind));
}
