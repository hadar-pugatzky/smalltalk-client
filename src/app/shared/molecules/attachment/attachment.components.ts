import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { fileKindColor, fileKindIcon, fileKindLabel, isMediaKind } from '@core/domain/file-kinds.util';
import { pvDragSeek, pvDurSec, pvFmt, pvHash, pvPages, pvRand } from '@core/domain/file-content.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { ST_REQ_ICON } from '@shared/consts/attachment.consts';
export const rqTip = (st: string, what?: string) =>
  st === 'requestable' ? 'בקש ' + (what || 'קובץ') : 'לא ניתן לבקש את קובץ זה';

/** Atom · "request this file" centre button (or the not-requestable tip) */
@Component({
  selector: 'st-req-center',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@if (state() !== 'requestable') {
      <span class="rq-tip">לא ניתן לבקש את קובץ זה</span>
    } @else {
      <div class="rq-center r">
        <button
          class="rq-ic"
          [attr.data-tip]="tip()"
          (click)="$event.stopPropagation(); request.emit()"
        >
          <svg
            st-icon
            [name]="REQ"
            [size]="22"
          ></svg>
        </button>
      </div>
    }`,
})
export class ReqCenterComponent {
  readonly state = input('');
  readonly what = input('');
  readonly request = output<void>();
  readonly REQ = ST_REQ_ICON;
  readonly tip = computed(() => rqTip(this.state(), this.what()));
}

/** Molecule · voice note / music player with a seekable waveform */
@Component({
  selector: 'st-audio-att',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    [class]="'file-att audio-att' + (music() ? ' music' : '') + (present() ? '' : ' off rq-' + att().state)"
    (contextmenu)="ctx.emit($event)"
  >
    @if (music()) {
      <div class="mcover">
        <svg
          st-icon
          name="music"
          [size]="22"
        ></svg>
      </div>
    }
    @if (att().state === 'unavailable') {
      <span class="rq-tip">לא ניתן לבקש את קובץ זה</span>
    } @else {
      <button
        class="pbtn"
        [class.rq-ic]="!present()"
        [attr.data-tip]="present() ? null : tip()"
        (click)="present() ? toggle() : request.emit()"
      >
        <svg
          st-icon
          [name]="!present() ? REQ : on() ? 'pause' : 'play'"
          [size]="18"
        ></svg>
      </button>
    }
    <div class="acol">
      @if (!att().voice) {
        <div class="aname">
          <bdi>{{ music() ? att().name.replace(ext, '') : att().name }}</bdi>
          @if (music() && att().artist) {
            <span> · {{ att().artist }}</span>
          }
        </div>
      }
      <div
        class="wave"
        #wave
        (pointerdown)="seek($event)"
      >
        <div class="wv">
          @for (h of bars(); track $index) {
            <i [style.height]="min100(h) + '%'"></i>
          }
        </div>
        <div
          class="wv on"
          [style.clip-path]="'inset(0 ' + (100 - min100((t() / total()) * 100)) + '% 0 0)'"
        >
          @for (h of bars(); track $index) {
            <i [style.height]="min100(h) + '%'"></i>
          }
        </div>
      </div>
      <div class="arow">
        <span class="adur">{{ t() > 0 ? fmt(t()) : att().dur || '0:14' }}</span>
        @if (present()) {
          <button
            class="arate"
            (click)="cycleRate()"
          >
            {{ rate() }}×
          </button>
        }
        @if (present()) {
          <button
            class="aopen"
            title="פתח בתצוגה מקדימה"
            (click)="open.emit()"
          >
            <svg
              st-icon
              name="expand"
              [size]="14"
            ></svg>
          </button>
        }
      </div>
    </div>
  </div>`,
})
export class AudioAttComponent implements AfterViewInit, OnDestroy {
  readonly att = input.required<any>();
  readonly open = output<void>();
  readonly request = output<void>();
  readonly ctx = output<MouseEvent>();
  private wave = viewChild<ElementRef<HTMLElement>>('wave');
  readonly REQ = ST_REQ_ICON;
  readonly ext = /\.[^.]+$/;
  readonly fmt = pvFmt;
  readonly present = computed(() => this.att().state === 'present');
  readonly music = computed(() => this.att().kind === 'music');
  readonly total = computed(() => pvDurSec(this.att().dur));
  readonly tip = computed(() => rqTip(this.att().state, 'הקלטה'));
  readonly t = signal(0);
  readonly on = signal(false);
  readonly rate = signal(1);
  readonly nb = signal(40);
  readonly bars = computed(() => {
    const r = pvRand(pvHash(this.att().name));
    return Array.from({ length: this.nb() }, (_, i) => 12 + Math.abs(Math.sin(i * 0.37 + r() * 2)) * 70 + r() * 18);
  });
  private raf = 0;
  private ro: ResizeObserver | null = null;
  min100 = (v: number) => Math.min(100, v);
  ngAfterViewInit(): void {
    const el = this.wave()?.nativeElement;
    if (!el) return;
    const upd = () => {
      const w = el.clientWidth;
      if (w) this.nb.set(Math.max(16, Math.floor((w + 2) / 5)));
    };
    upd();
    this.ro = new ResizeObserver(upd);
    this.ro.observe(el);
  }
  toggle(): void {
    if (this.on()) {
      this.on.set(false);
      cancelAnimationFrame(this.raf);
      return;
    }
    this.on.set(true);
    let last = performance.now();
    const f = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const n = this.t() + dt * this.rate();
      if (n >= this.total()) {
        this.on.set(false);
        this.t.set(0);
        return;
      }
      this.t.set(n);
      this.raf = requestAnimationFrame(f);
    };
    this.raf = requestAnimationFrame(f);
  }
  cycleRate(): void {
    this.rate.update((r) => (r === 1 ? 1.5 : r === 1.5 ? 2 : 1));
  }
  seek(e: PointerEvent): void {
    if (this.present()) pvDragSeek(e, this.wave()!.nativeElement, (f: number) => this.t.set(f * this.total()));
  }
  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
  }
}

/** Molecule · any attachment: media tile, audio, or document card */
@Component({
  selector: 'st-attachment',
  standalone: true,
  imports: [IconComponent, ReqCenterComponent, AudioAttComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let a = att();
    @if (media()) {
      <div
        [class]="'att ' + a.kind + (a.state === 'unavailable' ? ' locked' : '') + (present() ? '' : ' rq-' + a.state)"
        (click)="present() && open.emit()"
        (contextmenu)="ctx.emit($event)"
        [style.cursor]="present() ? 'pointer' : 'default'"
      >
        <div class="ph">
          <span class="ph-ico"
            ><svg
              st-icon
              [name]="a.kind === 'video' ? 'video' : 'image'"
              [size]="40"
            ></svg
          ></span>
        </div>
        @if (a.kind === 'video' && present()) {
          <div class="play">
            <span
              ><svg
                st-icon
                name="play"
                [size]="24"
              ></svg
            ></span>
          </div>
        }
        @if (a.kind === 'gif') {
          <span class="gif-badge">GIF</span>
        }
        @if (a.dur && a.kind === 'video') {
          <span class="dur">{{ a.dur }}</span>
        }
        @if (!present() && a.kind !== 'gif') {
          <span class="rq-kind"
            ><svg
              st-icon
              [name]="a.kind === 'video' ? 'video' : 'image'"
              [size]="14"
            ></svg
            >{{ a.kind === 'video' ? 'סרטון' : 'תמונה' }}</span
          >
        }
        @if (!present()) {
          <st-req-center
            [state]="a.state"
            (request)="request.emit()"
          />
        }
      </div>
    } @else if (a.kind === 'audio' || a.kind === 'music') {
      <st-audio-att
        [att]="a"
        (open)="open.emit()"
        (request)="request.emit()"
        (ctx)="ctx.emit($event)"
      />
    } @else {
      <div
        [class]="'doc-att' + (present() ? '' : ' off rq-' + a.state)"
        (contextmenu)="ctx.emit($event)"
      >
        @if (a.kind === 'pdf' || a.kind === 'doc' || a.kind === 'ppt') {
          <div
            [class]="'doc-peek k-' + a.kind"
            (click)="present() && open.emit()"
          >
            <div class="pk-sheet">
              <b [style.background]="color()"></b><i></i><i></i><i class="s"></i><i></i><i class="s"></i>
            </div>
            @if (present()) {
              <span class="pk-eye"
                ><svg
                  st-icon
                  name="eye"
                  [size]="16"
                ></svg>
                תצוגה מקדימה</span
              >
            }
          </div>
        }
        <div
          class="file-att"
          (click)="present() && open.emit()"
          [style.cursor]="present() ? 'pointer' : 'default'"
        >
          <div
            class="ficon"
            [style.background]="color()"
          >
            <svg
              st-icon
              [name]="icon()"
              [size]="20"
            ></svg>
          </div>
          <div class="fmeta">
            <div class="fname">
              <bdi>{{ a.name }}</bdi>
            </div>
            <div class="fsub">{{ sub() }}</div>
          </div>
          @if (a.state === 'unavailable') {
            <span class="rq-tip">לא ניתן לבקש את קובץ זה</span>
          } @else {
            <button
              class="fact"
              [class.rq-ic]="!present()"
              [attr.data-tip]="present() ? null : tip()"
              (click)="$event.stopPropagation(); present() ? open.emit() : request.emit()"
              [title]="present() ? 'תצוגה מקדימה' : ''"
            >
              <svg
                st-icon
                [name]="present() ? 'eye' : REQ"
                [size]="20"
              ></svg>
            </button>
          }
        </div>
      </div>
    }`,
})
export class AttachmentComponent {
  readonly att = input.required<any>();
  readonly open = output<void>();
  readonly request = output<void>();
  readonly ctx = output<MouseEvent>();
  readonly REQ = ST_REQ_ICON;
  readonly present = computed(() => this.att().state === 'present');
  readonly media = computed(() => isMediaKind(this.att().kind));
  readonly color = computed(() => fileKindColor(this.att().kind));
  readonly icon = computed(() => fileKindIcon(this.att().kind));
  readonly tip = computed(() => rqTip(this.att().state));
  readonly sub = computed(() => {
    const a = this.att();
    return [
      fileKindLabel(a.kind),
      a.kind === 'pdf' || a.kind === 'doc' ? pvPages(a) + ' עמ׳' : null,
      a.kind === 'ppt' && a.pages ? a.pages + ' שקפים' : null,
      a.kind === 'zip' && a.files ? a.files + ' קבצים' : null,
      a.size,
    ]
      .filter(Boolean)
      .join(' · ');
  });
}
