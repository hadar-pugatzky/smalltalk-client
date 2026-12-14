import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { D, TZ } from '@core/data/corpus.db';
import { fileKindColor, fileKindIcon, fileKindLabel, isMediaKind } from '@core/domain/file-kinds.util';
import {
  pvDir,
  pvDragSeek,
  pvDurSec,
  pvFmt,
  pvHash,
  pvLang,
  pvMakeVt,
  pvAudioLang,
  pvPages,
  pvPick,
  pvRand,
  pvT,
  pvTitle,
} from '@core/domain/file-content.util';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { docPage, slideModel } from './doc-pages.util';
import { Playback } from './playback.state';
import { ST_REQ_ICON } from '@shared/molecules/attachment/attachment.consts';
import { DocPage } from '@features/details/types/doc-pages.types';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ---------- document page (PDF / Word) ---------- */
@Component({
  selector: 'st-pv-doc-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` @let pg = page();
    <div
      class="pvd-page"
      [class.word]="word()"
      [attr.dir]="dir()"
    >
      @for (b of pg.blocks; track $index) {
        @switch (b.t) {
          @case ('head') {
            <div class="pvd-head">
              <div class="pvd-logo">{{ $any(b).logo }}</div>
              <div>
                <div class="pvd-org">{{ $any(b).org }}</div>
                <div class="pvd-small">{{ $any(b).ref }}</div>
              </div>
            </div>
          }
          @case ('title') {
            <h1 class="pvd-title">{{ $any(b).text }}</h1>
          }
          @case ('small') {
            <div
              class="pvd-small"
              [style.margin-bottom.px]="$any(b).mb"
            >
              {{ $any(b).text }}
            </div>
          }
          @case ('h2') {
            <h2 class="pvd-h2">{{ $any(b).text }}</h2>
          }
          @case ('p') {
            <p>
              @if ($any(b).n) {
                <b>{{ $any(b).n }}</b>
              }
              {{ $any(b).text }}
            </p>
          }
          @case ('table') {
            <table class="pvd-tbl">
              <thead>
                <tr>
                  <th>{{ pg.L.item }}</th>
                  <th>{{ pg.L.qty }}</th>
                  <th>{{ pg.L.price }}</th>
                  <th>{{ pg.L.sum }}</th>
                </tr>
              </thead>
              <tbody>
                @for (x of $any(b).rows; track $index) {
                  <tr>
                    <td>{{ x[0] }}</td>
                    <td>{{ x[1] }}</td>
                    <td>{{ x[2].toLocaleString() }}</td>
                    <td>{{ x[3].toLocaleString() }}</td>
                  </tr>
                }
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="3">{{ pg.L.sub }}</td>
                  <td>{{ $any(b).sub.toLocaleString() }}</td>
                </tr>
                <tr>
                  <td colspan="3">{{ pg.L.vat }}</td>
                  <td>{{ round($any(b).sub * 0.17).toLocaleString() }}</td>
                </tr>
                <tr class="tot">
                  <td colspan="3">{{ pg.L.total }}</td>
                  <td>{{ round($any(b).sub * 1.17).toLocaleString() }}</td>
                </tr>
              </tfoot>
            </table>
          }
        }
      }
      @if (pg.sign) {
        <div class="pvd-sign">
          <div><span></span>{{ pg.L.sign }}</div>
          <div><span></span>{{ pg.L.sign }}</div>
        </div>
      }
      <div class="pvd-foot">{{ pg.foot }}</div>
    </div>`,
})
export class PvDocPageComponent {
  readonly att = input.required<any>();
  readonly idx = input(0);
  readonly total = input(1);
  readonly lang = input('en');
  readonly word = input(false);
  readonly page = computed<DocPage>(() => docPage(this.att(), this.idx(), this.total(), this.lang()));
  readonly dir = computed(() => pvDir(this.lang()));
  round = Math.round;
}

@Component({
  selector: 'st-pv-doc-stage',
  standalone: true,
  imports: [IconComponent, PvDocPageComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div class="pv-doc">
    <div
      class="pv-tools"
      (click)="$event.stopPropagation()"
    >
      <button
        class="pvt"
        [class.on]="thumbs()"
        title="תצוגת עמודים"
        (click)="thumbs.set(!thumbs())"
      >
        <svg
          st-icon
          name="panel"
          [size]="18"
        ></svg>
      </button>
      <span class="pvt-sep"></span>
      <button
        class="pvt"
        title="עמוד קודם"
        [disabled]="cur() === 0"
        (click)="go(cur() - 1)"
      >
        <svg
          st-icon
          name="chevup"
          [size]="18"
        ></svg>
      </button>
      <span class="pvt-num">{{ cur() + 1 }} / {{ total() }}</span>
      <button
        class="pvt"
        title="עמוד הבא"
        [disabled]="cur() >= total() - 1"
        (click)="go(cur() + 1)"
      >
        <svg
          st-icon
          name="chevdown"
          [size]="18"
        ></svg>
      </button>
      <span class="pvt-sep"></span>
      <button
        class="pvt"
        title="הקטן"
        (click)="zoomBy(-0.15, 0.5)"
      >
        <svg
          st-icon
          name="zoomout"
          [size]="18"
        ></svg>
      </button>
      <span class="pvt-num">{{ round(zoom() * 100) }}%</span>
      <button
        class="pvt"
        title="הגדל"
        (click)="zoomBy(0.15, 2.5)"
      >
        <svg
          st-icon
          name="zoomin"
          [size]="18"
        ></svg>
      </button>
      <button
        class="pvt txt"
        (click)="fit()"
      >
        התאם לרוחב
      </button>
      <span
        class="pvt-kind"
        [style.background]="color()"
        >{{ word() ? 'DOCX' : 'PDF' }}</span
      >
    </div>
    <div class="pv-doc-body">
      @if (thumbs()) {
        <div
          class="pv-thumbs scroll"
          (click)="$event.stopPropagation()"
        >
          @for (i of pages(); track i) {
            <div
              class="pv-thumb"
              [class.on]="i === cur()"
              (click)="go(i)"
            >
              <div
                class="pv-thumb-in"
                [style.width.px]="W * 0.17"
                [style.height.px]="H * 0.17"
              >
                <div
                  style="transform:scale(.17);transform-origin:top left;position:absolute;top:0;left:0"
                  [style.width.px]="W"
                  [style.height.px]="H"
                >
                  <st-pv-doc-page
                    [att]="att()"
                    [idx]="i"
                    [total]="total()"
                    [lang]="lang()"
                    [word]="word()"
                  />
                </div>
              </div>
              <span>{{ i + 1 }}</span>
            </div>
          }
        </div>
      }
      <div
        class="pv-pages scroll"
        #sc
        (scroll)="onScroll()"
      >
        @for (i of pages(); track i) {
          <div
            #pg
            class="pv-page-wrap"
            [style.width.px]="W * zoom()"
            [style.height.px]="H * zoom()"
            (click)="$event.stopPropagation()"
          >
            <div
              style="transform-origin:top left;position:absolute;top:0;left:0"
              [style.transform]="'scale(' + zoom() + ')'"
              [style.width.px]="W"
              [style.height.px]="H"
            >
              <st-pv-doc-page
                [att]="att()"
                [idx]="i"
                [total]="total()"
                [lang]="lang()"
                [word]="word()"
              />
            </div>
          </div>
        }
      </div>
    </div>
  </div>`,
})
export class PvDocStageComponent {
  readonly att = input.required<any>();
  private sc = viewChild<ElementRef<HTMLElement>>('sc');
  private pgs = viewChildren<ElementRef<HTMLElement>>('pg');
  readonly W = 600;
  readonly H = 776;
  round = Math.round;
  readonly word = computed(() => this.att().kind === 'doc');
  readonly lang = computed(() => pvLang(this.att().name));
  readonly total = computed(() => pvPages(this.att()));
  readonly pages = computed(() => range(this.total()));
  readonly color = computed(() => fileKindColor(this.att().kind));
  readonly zoom = signal(1);
  readonly cur = signal(0);
  readonly thumbs = signal(true);
  zoomBy(d: number, lim: number): void {
    this.zoom.update((z) => (d < 0 ? Math.max(lim, +(z + d).toFixed(2)) : Math.min(lim, +(z + d).toFixed(2))));
  }
  go(i: number): void {
    const el = this.pgs()[i]?.nativeElement,
      s = this.sc()?.nativeElement;
    if (el && s)
      s.scrollTo({
        top: s.scrollTop + el.getBoundingClientRect().top - s.getBoundingClientRect().top - 6,
        behavior: 'smooth',
      });
  }
  onScroll(): void {
    const s = this.sc()?.nativeElement;
    if (!s) return;
    const mid = s.scrollTop + s.clientHeight / 3,
      st = s.getBoundingClientRect().top;
    let best = 0;
    this.pgs().forEach((r, i) => {
      if (r.nativeElement.getBoundingClientRect().top - st + s.scrollTop <= mid) best = i;
    });
    this.cur.set(best);
  }
  fit(): void {
    const s = this.sc()?.nativeElement;
    if (s) this.zoom.set(Math.min(2, Math.max(0.5, (s.clientWidth - 60) / this.W)));
  }
}

/* ---------- spreadsheet (XLSX / CSV) ---------- */
@Component({
  selector: 'st-pv-sheet-stage',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    class="pv-sheet"
    (click)="$event.stopPropagation()"
  >
    <div class="pv-tools">
      <span class="pvt-ref">{{ letters[sel()[1]] }}{{ sel()[0] + 1 }}</span
      ><span class="pvt-fx">fx</span
      ><span
        class="pvt-val"
        dir="auto"
        >{{ val() }}</span
      >
      <span
        class="pvt-kind"
        [style.background]="color()"
        >{{ csv() ? 'CSV' : 'XLSX' }}</span
      >
    </div>
    <div
      class="pv-grid scroll"
      [attr.dir]="dir()"
    >
      <table>
        <thead>
          <tr>
            <th class="rn"></th>
            @for (x of data()[0]; track $index; let c = $index) {
              <th [class.on]="sel()[1] === c">{{ letters[c] }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of data(); track $index; let ri = $index) {
            <tr [class.hdr]="ri === 0">
              <td
                class="rn"
                [class.on]="sel()[0] === ri"
              >
                {{ ri + 1 }}
              </td>
              @for (v of row; track $index; let c = $index) {
                <td
                  dir="auto"
                  [class.sel]="sel()[0] === ri && sel()[1] === c"
                  [class.num]="isNum(v)"
                  (click)="sel.set([ri, c])"
                >
                  {{ v }}
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <div class="pv-tabs">
      @for (t of tabs(); track t; let i = $index) {
        <button
          [class.on]="i === tab()"
          (click)="tab.set(i)"
        >
          {{ t }}
        </button>
      }
    </div>
  </div>`,
})
export class PvSheetStageComponent {
  readonly att = input.required<any>();
  readonly letters = 'ABCDEFGHIJ';
  readonly lang = computed(() => pvLang(this.att().name));
  readonly csv = computed(() => this.att().kind === 'csv');
  readonly tabs = computed(() => (this.csv() ? [this.att().name] : pvT(this.lang()).sheets));
  readonly color = computed(() => fileKindColor(this.att().kind));
  readonly dir = computed(() => pvDir(this.lang()));
  readonly tab = signal(0);
  readonly sel = signal<[number, number]>([1, 1]);
  readonly data = computed(() => {
    const att = this.att(),
      T = pvT(this.lang()),
      csv = this.csv(),
      r = pvRand(pvHash(att.name + this.tab()));
    let cols = T.cols;
    if (csv && /bench/i.test(att.name)) cols = ['engine', 'dataset', 'p50_ms', 'p99_ms', 'qps', 'recall@10'];
    else if (csv) cols = ['id', 'age', 'sex', 'lactate', 'wbc', 'outcome'];
    const rows: any[][] = [cols];
    for (let i = 0; i < 28; i++) {
      if (csv && /bench/i.test(att.name))
        rows.push([
          pvPick(r, ['qdrant', 'milvus', 'pgvector']),
          pvPick(r, ['sift-1m', 'glove-100', 'deep-10m']),
          (2 + r() * 8).toFixed(1),
          (10 + r() * 60).toFixed(1),
          Math.round(800 + r() * 4000),
          (0.9 + r() * 0.09).toFixed(3),
        ]);
      else if (csv)
        rows.push([
          `P${String(1001 + i)}`,
          18 + Math.floor(r() * 70),
          pvPick(r, ['M', 'F']),
          (0.8 + r() * 5).toFixed(1),
          (4 + r() * 16).toFixed(1),
          pvPick(r, ['discharged', 'ICU', 'ward']),
        ]);
      else {
        const d = 1 + Math.floor(r() * 28);
        rows.push([
          `${String(d).padStart(2, '0')}.09.2024`,
          pvPick(r, T.items),
          pvPick(r, T.people),
          1 + Math.floor(r() * 20),
          (100 + Math.floor(r() * 9000)).toLocaleString(),
          pvPick(r, T.status),
        ]);
      }
    }
    return rows;
  });
  readonly val = computed(() => {
    const d = this.data(),
      s = this.sel();
    return String((d[s[0]] ? d[s[0]][s[1]] : '') ?? '');
  });
  isNum = (v: any) => typeof v === 'number' || /^[\d.,]+$/.test(v);
}

/* ---------- slides (PPTX) ---------- */
@Component({
  selector: 'st-pv-slide',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` @let s = slide();
    @if (s.title) {
      <div
        class="pvs-slide title"
        [attr.dir]="dir()"
        [style.--sh]="s.hue"
      >
        <div class="pvs-kicker">{{ s.kicker }}</div>
        <div class="pvs-big">{{ s.big }}</div>
        <div class="pvs-sub">09 · 2024</div>
      </div>
    } @else {
      <div
        class="pvs-slide"
        [attr.dir]="dir()"
        [style.--sh]="s.hue"
      >
        <div class="pvs-h">{{ s.h }}</div>
        <div [class]="'pvs-body v' + s.variant">
          <ul>
            @for (b of s.bullets; track $index) {
              <li>{{ b }}</li>
            }
          </ul>
          @if (s.chart) {
            <div class="pvs-chart">
              @for (h of s.chart; track $index) {
                <i [style.height]="h + '%'"></i>
              }
            </div>
          }
          @if (s.variant === 2) {
            <div class="pvs-img">
              <svg
                st-icon
                name="image"
                [size]="30"
              ></svg
              ><span>image</span>
            </div>
          }
        </div>
        <div class="pvs-num">{{ s.num }}</div>
      </div>
    }`,
})
export class PvSlideComponent {
  readonly att = input.required<any>();
  readonly idx = input(0);
  readonly lang = input('en');
  readonly slide = computed(() => slideModel(this.att(), this.idx(), this.lang()));
  readonly dir = computed(() => pvDir(this.lang()));
}

@Component({
  selector: 'st-pv-slides-stage',
  standalone: true,
  imports: [IconComponent, PvSlideComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    class="pv-slides"
    (click)="$event.stopPropagation()"
  >
    <div class="pv-tools">
      <button
        class="pvt"
        [disabled]="cur() === 0"
        (click)="cur.set(cur() - 1)"
      >
        <svg
          st-icon
          name="chevright"
          [size]="18"
        ></svg>
      </button>
      <span class="pvt-num">שקף {{ cur() + 1 }} / {{ total() }}</span>
      <button
        class="pvt"
        [disabled]="cur() >= total() - 1"
        (click)="cur.set(cur() + 1)"
      >
        <svg
          st-icon
          name="chevleft"
          [size]="18"
        ></svg>
      </button>
      <span
        class="pvt-kind"
        [style.background]="pptColor"
        >PPTX</span
      >
    </div>
    <div class="pv-doc-body">
      <div
        class="pv-thumbs scroll"
        (click)="$event.stopPropagation()"
      >
        @for (i of slides(); track i) {
          <div
            class="pv-thumb"
            [class.on]="i === cur()"
            (click)="cur.set(i)"
          >
            <div
              class="pv-thumb-in"
              style="width:128px;height:72px"
            >
              <div
                style="transform:scale(.16);transform-origin:top left;width:800px;height:450px;position:absolute;top:0;left:0"
              >
                <st-pv-slide
                  [att]="att()"
                  [idx]="i"
                  [lang]="lang()"
                />
              </div>
            </div>
            <span>{{ i + 1 }}</span>
          </div>
        }
      </div>
      <div
        class="pv-slide-main"
        #main
      >
        <div
          class="pv-slide-fit"
          [style.width.px]="800 * sc()"
          [style.height.px]="450 * sc()"
        >
          <div
            style="transform-origin:top left;position:absolute;top:0;left:0"
            [style.transform]="'scale(' + sc() + ')'"
          >
            <st-pv-slide
              [att]="att()"
              [idx]="cur()"
              [lang]="lang()"
            />
          </div>
        </div>
      </div>
    </div>
  </div>`,
})
export class PvSlidesStageComponent implements AfterViewInit, OnDestroy {
  readonly att = input.required<any>();
  private main = viewChild<ElementRef<HTMLElement>>('main');
  readonly pptColor = fileKindColor('ppt');
  readonly lang = computed(() => pvLang(this.att().name));
  readonly total = computed(() => this.att().pages || 10);
  readonly slides = computed(() => range(this.total()));
  readonly cur = signal(0);
  readonly sc = signal(0.8);
  private ro: ResizeObserver | null = null;
  ngAfterViewInit(): void {
    const el = this.main()?.nativeElement;
    if (!el) return;
    this.ro = new ResizeObserver(() =>
      this.sc.set(Math.max(0.2, Math.min(el.clientWidth / 800, el.clientHeight / 450))),
    );
    this.ro.observe(el);
  }
  ngOnDestroy(): void {
    this.ro?.disconnect();
  }
}

/* ---------- text / log ---------- */
@Component({
  selector: 'st-pv-text-stage',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `<div
    class="pv-text scroll"
    [class.log]="log()"
    [attr.dir]="log() ? 'ltr' : dir()"
    (click)="$event.stopPropagation()"
  >
    @for (l of lines(); track $index; let i = $index) {
      <div
        class="ln"
        [class.err]="l.includes('ERROR')"
        [class.warn]="!l.includes('ERROR') && l.includes('WARN')"
      >
        <span class="no">{{ i + 1 }}</span><span class="tx">{{ l }}</span>
      </div>
    }
  </div>`,
})
export class PvTextStageComponent {
  readonly att = input.required<any>();
  readonly lang = computed(() => pvLang(this.att().name));
  readonly dir = computed(() => pvDir(this.lang()));
  readonly log = computed(() => /\.log$/i.test(this.att().name));
  readonly lines = computed<string[]>(() => {
    const name = this.att().name,
      T = pvT(this.lang()),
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
    if (/קניות|list|shopping/i.test(name)) return T.list.map((x: string) => '☐ ' + x);
    if (/תמלול|transcript/i.test(name))
      return T.trans.map(
        (x: any, i: number) => `[${pvFmt(i * 11)}] ${i % 2 ? 'דובר ב׳' : 'דובר א׳'}: ${Array.isArray(x) ? x[0] : x}`,
      );
    return T.para.concat(T.para.slice(0, 3));
  });
}

/* ---------- zip archive ---------- */
@Component({
  selector: 'st-pv-zip-stage',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` <div
    class="pv-zip"
    (click)="$event.stopPropagation()"
  >
    <div class="pvz-head">
      <div
        class="ficon"
        [style.background]="zipColor"
      >
        <svg
          st-icon
          name="zip"
          [size]="26"
        ></svg>
      </div>
      <div>
        <div class="pvz-name">{{ att().name }}</div>
        <div class="pvz-sub">{{ n() }} קבצים · {{ att().size }} דחוס · {{ fmtKb(tot()) }} לא דחוס · ZIP (Deflate)</div>
      </div>
      <button
        class="pvz-btn"
        (click)="toast('מחלץ את ' + att().name)"
      >
        <svg
          st-icon
          name="download"
          [size]="16"
        ></svg>
        חלץ הכל
      </button>
    </div>
    <div class="pvz-list scroll">
      <div class="pvz-row hd"><span>שם</span><span>נתיב</span><span>גודל</span><span>שונה</span></div>
      @for (x of rows(); track $index; let i = $index) {
        <div
          class="pvz-row"
          (click)="toast('מחלץ ופותח: ' + x.nm)"
        >
          <span class="nm"
            ><i [style.color]="kColor(x.e)"
              ><svg
                st-icon
                [name]="kIcon(x.e)"
                [size]="16"
              ></svg></i
            ><bdi>{{ x.nm }}</bdi></span
          >
          <span class="mono">{{ x.folder || '/' }}</span><span class="mono">{{ fmtKb(x.kb) }}</span
          ><span class="mono">{{ pad2(1 + (i % 12)) }}.09.2024</span>
        </div>
      }
    </div>
  </div>`,
})
export class PvZipStageComponent {
  private store = inject(AppStore);
  readonly att = input.required<any>();
  readonly zipColor = fileKindColor('zip');
  readonly n = computed(() => this.att().files || 10);
  readonly rows = computed(() => {
    const att = this.att(),
      r = pvRand(pvHash(att.name)),
      base = pvTitle(att.name).replace(/\s+/g, '_');
    const photo = /select|raw|port|photo|screen|скрин|отзыв/i.test(att.name),
      code = /script|monitor|hotfix|analysis/i.test(att.name);
    const exts = photo
      ? /raw/i.test(att.name)
        ? ['CR3', 'CR3', 'XMP']
        : ['jpg', 'png']
      : code
        ? ['py', 'yml', 'sh', 'json', 'md']
        : ['pdf', 'pdf', 'docx', 'xlsx', 'jpg'];
    return Array.from({ length: Math.min(this.n(), 120) }, (_, i) => {
      const e = pvPick(r, exts);
      const nm = code
        ? pvPick(r, ['main', 'config', 'deploy', 'alerts', 'utils', 'README', 'requirements', 'cleanup']) +
          '_' +
          (i + 1) +
          '.' +
          e
        : `${base}_${String(i + 1).padStart(3, '0')}.${e}`;
      const kb = photo ? 2000 + r() * 30000 : code ? 1 + r() * 40 : 40 + r() * 900;
      return { nm, e, kb, folder: i % 7 === 0 && !code ? 'extra/' : '' };
    });
  });
  readonly tot = computed(() => this.rows().reduce((a, x) => a + x.kb, 0));
  fmtKb = (kb: number) => (kb > 1000 ? (kb / 1000).toFixed(1) + ' MB' : Math.max(1, Math.round(kb)) + ' KB');
  private kindOf = (e: string) =>
    (
      ({
        jpg: 'image',
        png: 'image',
        CR3: 'image',
        pdf: 'pdf',
        docx: 'doc',
        xlsx: 'xls',
        py: 'txt',
        yml: 'txt',
        sh: 'txt',
        json: 'txt',
        md: 'txt',
        XMP: 'txt',
      }) as any
    )[e] || 'file';
  kColor = (e: string) => fileKindColor(this.kindOf(e));
  kIcon = (e: string) => fileKindIcon(this.kindOf(e));
  pad2 = (n: number) => String(n).padStart(2, '0');
  toast(text: string): void {
    this.store.dispatch({ type: 'TOAST', text });
  }
}

/* ---------- audio (voice note / music) with transcript ---------- */
@Component({
  selector: 'st-pv-audio-stage',
  standalone: true,
  imports: [IconComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let it = item();
    <div
      class="pv-audio"
      (click)="$event.stopPropagation()"
    >
      <div class="pva-card">
        <div class="pva-top">
          @if (music()) {
            <div class="pva-cover">
              <svg
                st-icon
                name="music"
                [size]="44"
              ></svg>
            </div>
          } @else {
            <div class="pva-av">
              <div
                st-avatar
                [name]="sender()?.name"
                [letter]="sender()?.letter"
                [color]="sender()?.color"
                [size]="72"
                [fontSize]="30"
              ></div>
              <span class="mic"
                ><svg
                  st-icon
                  name="mic"
                  [size]="16"
                ></svg
              ></span>
            </div>
          }
          <div class="pva-meta">
            <div class="pva-title">{{ music() ? title(it.name) : it.voice ? 'הודעה קולית' : title(it.name) }}</div>
            <div class="pva-sub">
              {{ music() ? it.artist || 'אמן לא ידוע' : (sender()?.name || '') + ' · ' + TZ(it.time) }}
            </div>
            <div class="pva-tags">
              @if (!it.voice) {
                <span>{{ music() ? 'MP3 · 320kbps' : 'AAC · 44.1kHz' }}</span>
              }
              <span>{{ it.size }}</span>
            </div>
          </div>
        </div>
        <div
          class="pva-wave"
          #wave
          (pointerdown)="seek($event)"
        >
          <div class="wv">
            @for (h of bars(); track $index) {
              <i [style.height]="h + '%'"></i>
            }
          </div>
          <div
            class="wv on"
            [style.clip-path]="'inset(0 ' + (100 - min100((pb.t() / pb.total) * 100)) + '% 0 0)'"
          >
            @for (h of bars(); track $index) {
              <i [style.height]="h + '%'"></i>
            }
          </div>
        </div>
        <div class="pva-ctrl">
          <span class="pva-time">{{ fmt(pb.t()) }}</span>
          <div class="pva-btns">
            <button
              class="pva-play"
              (click)="pb.toggle()"
            >
              <svg
                st-icon
                [name]="pb.on() ? 'pause' : 'play'"
                [size]="28"
              ></svg></button
            ><button
              class="pva-rate"
              title="מהירות"
              (click)="pb.cycle()"
            >
              {{ pb.rate() }}×
            </button>
          </div>
          <span class="pva-time">{{ fmt(pb.total) }}</span>
        </div>
      </div>
      @if (segs().length) {
        <div class="pva-trans scroll">
          @for (s of segs(); track $index; let i = $index) {
            <div
              class="pva-seg"
              [class.on]="pb.t() >= i * segLen() && pb.t() < (i + 1) * segLen() && pb.t() > 0"
              (click)="pb.t.set(i * segLen())"
            >
              <span class="ts">{{ fmt(i * segLen()) }}</span>
              <div>
                <div dir="auto">{{ s[0] }}</div>
                @if (s[1] && tr() === 'loading') {
                  <div class="trsk"></div>
                }
                @if (s[1] && tr() === 'on') {
                  <div class="tr">{{ s[1] }}</div>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>`,
})
export class PvAudioStageComponent implements OnInit, OnDestroy {
  readonly item = input.required<any>();
  readonly chat = input<any>(null);
  readonly tr = input('off');
  private wave = viewChild<ElementRef<HTMLElement>>('wave');
  pb!: Playback;
  readonly TZ = TZ;
  readonly fmt = pvFmt;
  readonly title = pvTitle;
  min100 = (v: number) => Math.min(100, v);
  ngOnInit(): void {
    this.pb = new Playback(pvDurSec(this.item().dur));
  }
  readonly music = computed(() => this.item().kind === 'music');
  readonly sender = computed<any>(() => D.P[this.item().sender]);
  readonly bars = computed(() => {
    const r = pvRand(pvHash(this.item().name));
    return Array.from({ length: 90 }, (_, i) => 12 + Math.abs(Math.sin(i * 0.37 + r() * 2)) * 70 + r() * 18);
  });
  readonly segs = computed<any[]>(() => {
    const it = this.item(),
      chat = this.chat();
    const vmsg = chat && it.msgId ? chat.days.flatMap((d: any) => d.msgs).find((x: any) => x.id === it.msgId) : null;
    const lang = vmsg && vmsg.vt ? vmsg.vt.lang : pvAudioLang(it, chat);
    return vmsg && vmsg.vt ? vmsg.vt.segs : lang ? pvMakeVt(it.name, it.dur, lang) : [];
  });
  readonly segLen = computed(() => pvDurSec(this.item().dur) / Math.max(1, this.segs().length));
  seek(e: PointerEvent): void {
    pvDragSeek(e, this.wave()!.nativeElement, this.pb.seek);
  }
  ngOnDestroy(): void {
    this.pb?.destroy();
  }
}

/* ---------- video ---------- */
@Component({
  selector: 'st-pv-video-stage',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    class="pv-video"
    (click)="$event.stopPropagation()"
  >
    <div
      class="pvv-screen"
      [style.aspect-ratio]="ar()"
      (click)="pb.toggle()"
    >
      <div class="pvv-frame">
        <svg
          st-icon
          name="video"
          [size]="46"
        ></svg
        ><span>{{ item().name }}</span
        ><span class="fr">frame {{ fmt(pb.t()) }} · {{ floor(pb.t() * 30) }}</span>
      </div>
      @if (!pb.on()) {
        <div class="pvv-big">
          <svg
            st-icon
            name="play"
            [size]="34"
          ></svg>
        </div>
      }
      <div
        class="pvv-bar"
        (click)="$event.stopPropagation()"
      >
        <button (click)="pb.toggle()">
          <svg
            st-icon
            [name]="pb.on() ? 'pause' : 'play'"
            [size]="20"
          ></svg>
        </button>
        <span class="tm">{{ fmt(pb.t()) }} / {{ fmt(pb.total) }}</span>
        <div
          class="pvv-track"
          #bar
          (pointerdown)="seek($event)"
        >
          <i [style.width]="(pb.t() / pb.total) * 100 + '%'"></i>
        </div>
        <button
          class="rate"
          (click)="pb.cycle()"
        >
          {{ pb.rate() }}×
        </button>
        <button>
          <svg
            st-icon
            name="volume"
            [size]="19"
          ></svg>
        </button>
      </div>
    </div>
  </div>`,
})
export class PvVideoStageComponent implements OnInit, OnDestroy {
  readonly item = input.required<any>();
  private bar = viewChild<ElementRef<HTMLElement>>('bar');
  pb!: Playback;
  readonly fmt = pvFmt;
  floor = Math.floor;
  readonly ar = computed(() => ['16/9', '9/16', '16/9', '4/3'][pvHash(this.item().name) % 4]);
  ngOnInit(): void {
    this.pb = new Playback(pvDurSec(this.item().dur));
  }
  seek(e: PointerEvent): void {
    pvDragSeek(e, this.bar()!.nativeElement, this.pb.seek);
  }
  ngOnDestroy(): void {
    this.pb?.destroy();
  }
}

/* ---------- image ---------- */
@Component({
  selector: 'st-pv-image-stage',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    class="pv-image"
    (click)="$event.stopPropagation()"
    (wheel)="onWheel($event)"
    (mousedown)="drag = [$event.clientX - pan()[0], $event.clientY - pan()[1]]"
    (mousemove)="move($event)"
    (mouseup)="drag = null"
    (mouseleave)="drag = null"
    [style.cursor]="z() > 1 ? 'grab' : 'zoom-in'"
    (dblclick)="z.set(z() > 1 ? 1 : 2)"
  >
    <div
      class="pvi-img"
      [style.aspect-ratio]="ar()"
      [style.transform]="'translate(' + pan()[0] + 'px,' + pan()[1] + 'px) scale(' + z() + ') rotate(' + rot() + 'deg)'"
    >
      <svg
        st-icon
        name="image"
        [size]="52"
      ></svg
      ><span>{{ item().name }}</span>
      @if (item().kind === 'gif') {
        <span class="gif-badge big">GIF</span>
      }
    </div>
    <div class="pvi-tools">
      <button
        class="pvt"
        (click)="z.set(max(0.4, +(z() - 0.25).toFixed(2)))"
      >
        <svg
          st-icon
          name="zoomout"
          [size]="18"
        ></svg>
      </button>
      <span class="pvt-num">{{ round(z() * 100) }}%</span>
      <button
        class="pvt"
        (click)="z.set(min(5, +(z() + 0.25).toFixed(2)))"
      >
        <svg
          st-icon
          name="zoomin"
          [size]="18"
        ></svg>
      </button>
      <button
        class="pvt"
        title="סובב"
        (click)="rot.set(rot() + 90)"
      >
        <svg
          st-icon
          name="rotate"
          [size]="18"
        ></svg>
      </button>
      <button
        class="pvt txt"
        (click)="reset()"
      >
        איפוס
      </button>
    </div>
  </div>`,
})
export class PvImageStageComponent {
  readonly item = input.required<any>();
  readonly z = signal(1);
  readonly rot = signal(0);
  readonly pan = signal<[number, number]>([0, 0]);
  drag: number[] | null = null;
  max = Math.max;
  min = Math.min;
  round = Math.round;
  readonly ar = computed(() => ['4/3', '3/4', '16/9', '1/1'][pvHash(this.item().name) % 4]);
  onWheel(e: WheelEvent): void {
    this.z.update((v) => Math.max(0.4, Math.min(5, +(v * (e.deltaY < 0 ? 1.12 : 0.9)).toFixed(2))));
  }
  move(e: MouseEvent): void {
    if (this.drag && this.z() > 1) this.pan.set([e.clientX - this.drag[0], e.clientY - this.drag[1]]);
  }
  reset(): void {
    this.z.set(1);
    this.rot.set(0);
    this.pan.set([0, 0]);
  }
}

/* ---------- file not on the device ---------- */
@Component({
  selector: 'st-pv-missing-stage',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` @let it = item();
    <div
      [class]="'pv-missing ' + (rq() ? 'r' : 'u')"
      (click)="$event.stopPropagation()"
    >
      <div
        class="pvm-ic"
        [style.background]="media() ? 'rgba(255,255,255,.1)' : color()"
      >
        <svg
          st-icon
          [name]="icon()"
          [size]="40"
        ></svg>
      </div>
      <div
        class="pvm-name"
        dir="auto"
      >
        {{ it.name }}
      </div>
      <div class="pvm-sub">{{ label() }} · {{ it.size }}</div>
      <div class="pvm-msg">
        {{ rq() ? 'הקובץ לא הורד למכשיר עדיין. ניתן לשלוח בקשה לקבלתו.' : 'הקובץ אינו זמין ולא ניתן לבקש אותו.' }}
      </div>
      @if (rq()) {
        <button
          class="pvm-btn"
          (click)="request.emit()"
        >
          <svg
            st-icon
            [name]="REQ"
            [size]="18"
          ></svg
          >בקש קובץ
        </button>
      } @else {
        <span class="pvm-tag">לא ניתן לבקש</span>
      }
    </div>`,
})
export class PvMissingStageComponent {
  readonly item = input.required<any>();
  readonly request = output<void>();
  readonly REQ = ST_REQ_ICON;
  readonly rq = computed(() => this.item().state === 'requestable');
  readonly media = computed(() => isMediaKind(this.item().kind));
  readonly color = computed(() => fileKindColor(this.item().kind));
  readonly icon = computed(() => fileKindIcon(this.item().kind));
  readonly label = computed(() => fileKindLabel(this.item().kind));
}

export const VIEWER_STAGES = [
  PvDocStageComponent,
  PvSheetStageComponent,
  PvSlidesStageComponent,
  PvTextStageComponent,
  PvZipStageComponent,
  PvAudioStageComponent,
  PvVideoStageComponent,
  PvImageStageComponent,
  PvMissingStageComponent,
] as const;
