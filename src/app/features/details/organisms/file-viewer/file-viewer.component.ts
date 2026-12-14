import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { D, TZ } from '@core/data/corpus.db';
import { fileKindColor, fileKindIcon, fileKindLabel, isMediaKind } from '@core/domain/file-kinds.util';
import { pvAudioLang, pvExt, pvHash, pvPages, pvPick, pvRand } from '@core/domain/file-content.util';
import { loadedAtt } from '@core/domain/history.util';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { VIEWER_STAGES } from './viewer-stages.components';
import { PV_LANG_HE } from '@core/domain/file-content.consts';
import { ST_REQ_ICON } from '@shared/molecules/attachment/attachment.consts';

/* ---------- metadata panel ---------- */
@Component({
  selector: 'st-pv-info',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` <div
    class="pv-info scroll"
    (click)="$event.stopPropagation()"
  >
    <div class="pvi-h">פרטי קובץ</div>
    <div
      class="pvi-name"
      dir="auto"
    >
      {{ item().name }}
    </div>
    @for (r of model().rows; track r[0]) {
      <div class="pvi-row">
        <span>{{ r[0] }}</span><b dir="auto">{{ r[1] }}</b>
      </div>
    }
    @if (model().aLang; as al) {
      <button
        class="pvi-trbtn"
        [class.on]="tr() === 'on'"
        [disabled]="tr() === 'loading'"
        (click)="toggleTr.emit()"
      >
        <svg
          st-icon
          name="translate"
          [size]="16"
        ></svg
        >{{
          tr() === 'on'
            ? 'הסתר תרגום'
            : tr() === 'loading'
              ? 'מתרגם…'
              : al === 'he'
                ? 'תרגום תמלול לאנגלית'
                : 'תרגום תמלול לעברית'
        }}
      </button>
    }
    <div class="pvi-row col">
      <span>SHA-256</span><code>{{ model().hex }}</code>
    </div>
  </div>`,
})
export class PvInfoComponent {
  readonly item = input.required<any>();
  readonly chat = input<any>(null);
  readonly day = input('');
  readonly tr = input('off');
  readonly toggleTr = output<void>();
  readonly model = computed(() => {
    const item = this.item(),
      chat = this.chat(),
      day = this.day();
    const h = pvHash(item.name + item.size);
    const hex = Array.from({ length: 8 }, (_, i) => (pvHash(item.name + i) >>> 0).toString(16).padStart(8, '0')).join(
      '',
    );
    const r = pvRand(h);
    const mime = (
      {
        image: 'image/jpeg',
        gif: 'image/gif',
        video: 'video/mp4',
        pdf: 'application/pdf',
        doc: 'application/vnd…wordprocessingml',
        xls: 'application/vnd…spreadsheetml',
        csv: 'text/csv',
        ppt: 'application/vnd…presentationml',
        txt: 'text/plain',
        zip: 'application/zip',
        audio: item.voice ? 'audio/ogg; codecs=opus' : 'audio/mp4',
        music: 'audio/mpeg',
      } as any
    )[item.kind];
    const rows: any[][] = [
      [
        'מצב',
        item.state === 'requestable'
          ? 'לא הורד · ניתן לבקש'
          : item.state === 'unavailable'
            ? 'לא זמין · לא ניתן לבקש'
            : 'קיים',
      ],
      ['סוג', fileKindLabel(item.kind) + ' · .' + pvExt(item.name)],
      ['גודל', item.size],
      ['MIME', mime],
      ['שולח', D.P[item.sender]?.name],
      ['צ׳אט', chat?.title],
      ['אפליקציה', chat?.app?.name],
      ['נשלח', `${day || ''} · ${TZ(item.time)}`],
    ];
    if (item.kind === 'image' || item.kind === 'gif') {
      const cams = ['iPhone 13 · f/1.6', 'Galaxy S23 · f/1.8', 'Pixel 7 · f/1.9', 'Canon EOS R6 · 50mm'];
      rows.push(
        ['מידות', pvPick(r, ['4032 × 3024', '3024 × 4032', '1920 × 1080', '1600 × 1600'])],
        ['מצלמה', item.kind === 'gif' ? '—' : pvPick(r, cams)],
      );
      if (h % 3 === 0) rows.push(['GPS', `${(31.9 + r() * 1.2).toFixed(5)}, ${(34.7 + r() * 0.6).toFixed(5)}`]);
    }
    if (item.kind === 'video')
      rows.push(
        ['רזולוציה', pvPick(r, ['1920 × 1080 · 30fps', '1080 × 1920 · 30fps', '3840 × 2160 · 60fps'])],
        ['קודק', 'H.264 / AAC'],
        ['משך', item.dur],
      );
    if (item.kind === 'audio' || item.kind === 'music') rows.push(['משך', item.dur]);
    const aLang = item.kind === 'audio' ? pvAudioLang(item, chat) : null;
    if (aLang) rows.push(['שפת תמלול', PV_LANG_HE[aLang]]);
    if (item.kind === 'pdf' || item.kind === 'doc')
      rows.push(
        ['עמודים', pvPages(item)],
        [
          'יוצר',
          item.kind === 'pdf'
            ? pvPick(r, ['Adobe Acrobat 23.1', 'Microsoft Word 2021', 'Scanner · ScanSnap'])
            : 'Microsoft Word 2021',
        ],
      );
    if (item.kind === 'ppt') rows.push(['שקפים', item.pages || 10]);
    if (item.kind === 'zip') rows.push(['קבצים', item.files || 10], ['הצפנה', h % 4 === 0 ? 'מוגן בסיסמה' : 'ללא']);
    return { rows, hex, aLang };
  });
}

/* ---------- the viewer shell ---------- */
@Component({
  selector: 'st-file-viewer',
  standalone: true,
  imports: [IconComponent, AvatarComponent, PvInfoComponent, ...VIEWER_STAGES],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @if (chat() && cur(); as cur) {
    @let c = chat();
    @let sender = D.P[cur.sender];
    @let missing = cur.state && cur.state !== 'present';
    <div
      class="viewer pv"
      (mousedown)="down = $event.target"
      (click)="bgClick($event)"
    >
      <div
        class="viewer-bar"
        (click)="$event.stopPropagation()"
      >
        <div
          st-avatar
          [name]="sender?.name"
          [letter]="sender?.letter"
          [color]="sender?.color"
          [size]="38"
        ></div>
        <div class="vmeta">
          <div class="vname">
            <bdi>{{ cur.name }}</bdi>
          </div>
          <div class="vsub">
            {{ sender?.name }} · {{ day() ? day() + ' · ' : '' }}{{ TZ(cur.time) }} · {{ cur.size }} ·
            {{ ix() + 1 }} מתוך {{ items().length }}
          </div>
        </div>
        <button
          class="vbtn"
          [class.on]="info()"
          title="פרטי קובץ"
          (click)="info.set(!info())"
        >
          <svg
            st-icon
            name="info"
            [size]="22"
          ></svg>
        </button>
        @if (cur.msgId) {
          <button
            class="vbtn"
            title="עבור להודעה בצ׳אט"
            (click)="gotoMsg(cur)"
          >
            <svg
              st-icon
              name="goto"
              [size]="22"
            ></svg>
          </button>
        }
        <button
          class="vbtn"
          [title]="missing ? 'הקובץ אינו זמין להורדה' : 'הורדה'"
          [disabled]="missing"
          (click)="store.dispatch({ type: 'TOAST', text: 'מוריד את ' + cur.name })"
        >
          <svg
            st-icon
            name="download"
            [size]="22"
          ></svg>
        </button>
        <button
          class="vbtn"
          title="סגור (Esc)"
          (click)="close()"
        >
          <svg
            st-icon
            name="close"
            [size]="24"
          ></svg>
        </button>
      </div>
      <div class="pv-body">
        <div class="pv-main">
          @for (k of [cur]; track k.id) {
            @if (missing) {
              <st-pv-missing-stage
                [item]="k"
                (request)="store.dispatch({ type: 'REQUEST_FILE', name: k.name })"
              />
            } @else {
              @switch (k.kind) {
                @case ('pdf') {
                  <st-pv-doc-stage [att]="k" />
                }
                @case ('doc') {
                  <st-pv-doc-stage [att]="k" />
                }
                @case ('xls') {
                  <st-pv-sheet-stage [att]="k" />
                }
                @case ('csv') {
                  <st-pv-sheet-stage [att]="k" />
                }
                @case ('ppt') {
                  <st-pv-slides-stage [att]="k" />
                }
                @case ('txt') {
                  <st-pv-text-stage [att]="k" />
                }
                @case ('zip') {
                  <st-pv-zip-stage [att]="k" />
                }
                @case ('audio') {
                  <st-pv-audio-stage
                    [item]="k"
                    [chat]="c"
                    [tr]="tr()"
                  />
                }
                @case ('music') {
                  <st-pv-audio-stage
                    [item]="k"
                    [chat]="c"
                    [tr]="tr()"
                  />
                }
                @case ('video') {
                  <st-pv-video-stage [item]="k" />
                }
                @default {
                  <st-pv-image-stage [item]="k" />
                }
              }
            }
          }
          @if (items().length > 1 && ix() > 0) {
            <button
              class="viewer-nav prev"
              (click)="$event.stopPropagation(); setIdx(ix() - 1)"
            >
              <svg
                st-icon
                name="chevright"
                [size]="26"
              ></svg>
            </button>
          }
          @if (items().length > 1 && ix() < items().length - 1) {
            <button
              class="viewer-nav next"
              (click)="$event.stopPropagation(); setIdx(ix() + 1)"
            >
              <svg
                st-icon
                name="chevleft"
                [size]="26"
              ></svg>
            </button>
          }
        </div>
        @if (info()) {
          <st-pv-info
            [item]="cur"
            [chat]="c"
            [day]="day()"
            [tr]="tr()"
            (toggleTr)="onTr()"
          />
        }
      </div>
      <div
        class="viewer-strip scroll"
        (click)="$event.stopPropagation()"
      >
        @for (g of items(); track g.id; let i = $index) {
          <div
            [class]="
              'vthumb pvk' + (i === ix() ? ' on' : '') + (g.state && g.state !== 'present' ? ' st-' + g.state : '')
            "
            (click)="setIdx(i)"
            [title]="
              g.name + (g.state === 'requestable' ? ' · ניתן לבקש' : g.state === 'unavailable' ? ' · לא ניתן לבקש' : '')
            "
          >
            <div
              class="ph"
              [style.background]="isMedia(g.kind) ? null : kColor(g.kind)"
              [style.color]="isMedia(g.kind) ? null : '#fff'"
            >
              <svg
                st-icon
                [name]="kIcon(g.kind)"
                [size]="20"
              ></svg>
            </div>
            @if (!isMedia(g.kind)) {
              <span class="ext">{{ ext(g.name).slice(0, 4) }}</span>
            }
            @if (g.state === 'requestable') {
              <span class="vt-st"
                ><svg
                  st-icon
                  [name]="REQ"
                  [size]="12"
                ></svg
              ></span>
            }
          </div>
        }
      </div>
    </div>
  }`,
})
export class FileViewerComponent implements OnDestroy {
  readonly store = inject(AppStore);
  readonly D = D;
  readonly TZ = TZ;
  readonly REQ = ST_REQ_ICON;
  isMedia = isMediaKind;
  kColor = fileKindColor;
  kIcon = fileKindIcon;
  ext = pvExt;
  down: EventTarget | null = null;

  readonly v = computed(() => this.store.st().viewer);
  readonly chat = computed<any>(() => {
    const v = this.v();
    return v ? D.chats.find((c) => c.id === v.chatId) : null;
  });
  readonly items = computed<any[]>(() => {
    const v = this.v(),
      chat = this.chat();
    if (!v) return [];
    const L = untracked(loadedAtt);
    const loaded = L && chat && L.chatId === chat.id ? L.items : chat ? chat.gallery.filter((g: any) => g.msgId) : [];
    const list = [...loaded].reverse().filter((g: any) => g.kind !== 'location');
    const a = v.att;
    if (a && !list.some((g: any) => g.id === v.fileId))
      list.unshift({ id: v.fileId, ...a, sender: a.sender || chat?.participants[1], time: a.time || '' });
    return list;
  });
  readonly idx = signal(0);
  readonly ix = computed(() => Math.min(this.idx(), Math.max(0, this.items().length - 1)));
  readonly cur = computed<any>(() => this.items()[this.ix()] || null);
  readonly day = computed(() => {
    const cur = this.cur(),
      chat = this.chat();
    if (!cur || !chat) return '';
    if (cur.day) return cur.day;
    for (const d of chat.days) if (d.msgs.some((m: any) => m.id === cur.msgId)) return d.date;
    return '';
  });
  readonly info = signal(window.innerWidth > 1150);
  readonly tr = signal<'off' | 'loading' | 'on'>('off');
  private trT: any = 0;

  constructor() {
    effect(() => {
      const v = this.v(),
        items = this.items();
      if (!v) return;
      untracked(() =>
        this.idx.set(
          Math.max(
            0,
            items.findIndex((g) => g.id === v.fileId),
          ),
        ),
      );
    });
    effect(() => {
      this.ix();
      this.v();
      untracked(() => {
        clearTimeout(this.trT);
        this.tr.set('off');
      });
    });
  }

  setIdx(i: number): void {
    this.idx.set(Math.max(0, Math.min(this.items().length - 1, i)));
  }
  onTr(): void {
    if (this.tr() === 'on') {
      this.tr.set('off');
      return;
    }
    this.tr.set('loading');
    this.trT = setTimeout(() => this.tr.set('on'), 900);
  }
  close(): void {
    this.store.dispatch({ type: 'CLOSE_VIEWER' });
  }
  gotoMsg(cur: any): void {
    const id = this.chat().id;
    this.close();
    this.store.dispatch({ type: 'SCROLL_TO_MSG', chatId: id, msgId: cur.msgId });
  }
  bgClick(e: MouseEvent): void {
    const s = window.getSelection();
    if (this.down !== e.target || (s && !s.isCollapsed)) return;
    this.close();
  }

  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (!this.v()) return;
    if (/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName) && e.key !== 'Escape') return;
    if (e.key === 'Escape') this.close();
    else if (e.key === 'ArrowLeft') this.setIdx(this.ix() + 1);
    else if (e.key === 'ArrowRight') this.setIdx(this.ix() - 1);
  }
  ngOnDestroy(): void {
    clearTimeout(this.trT);
  }
}
