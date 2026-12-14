import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { D, TZ } from '@core/data/corpus.db';
import { stHay } from '@core/domain/file-content.util';
import { searchSkel } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { MultiHighlightComponent } from '@shared/atoms/highlight/multi-highlight.component';
import { CapChipComponent, CapTagsComponent } from '@shared/molecules/capsules/capsules.components';
import { SkelGsRowsComponent } from '@shared/molecules/skeletons/skeletons.component';
import { InfSentinelComponent, Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { KINDS, NL_FIELDS, NL_LABEL } from '@core/consts/query.consts';
import { NlParse } from '@core/types/query.types';
import { GsResult } from '@features/layout/types/top-bar.types';
import { FILE_IC, GS_SRC } from '@features/layout/consts/top-bar.consts';

/** Organism part · global-search results dropdown (natural-language readout + message hits) */
@Component({
  selector: 'st-gs-panel',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    MultiHighlightComponent,
    CapChipComponent,
    CapTagsComponent,
    SkelGsRowsComponent,
    InfSentinelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @if (noApp()) {
      <div class="gs-panel">
        <div
          class="su-noapp"
          style="padding:28px 16px"
        >
          <svg
            st-icon
            name="app"
            [size]="30"
          ></svg
          ><b>לא נבחרה אפליקציה</b><span>בחר קודם אפליקציה בסרגל העליון כדי לחפש בהודעות</span>
        </div>
      </div>
    } @else {
      <div class="gs-panel">
        <div class="gs-head">
          @if (loading()) {
            <span class="gs-ld"><span class="sk-spin"></span> מחפש בכל ההודעות…</span>
          } @else {
            <span>{{ results().length }} תוצאות בכל ההודעות</span>
          }
          <span class="gs-hint"><span class="kbd">Enter</span><span class="gs-hint-l">לכל התוצאות ברשימה</span></span>
        </div>
        @if (parsed().has) {
          <div class="gs-nlbar">
            <svg
              st-icon
              name="filter"
              [size]="13"
            ></svg
            ><span>זוהה חיפוש מורכב:</span>
            @for (t of parsed().terms; track $index; let i = $index) {
              @if (i > 0) {
                @if (t.miss) {
                  <b
                    class="gs-t gs-miss"
                    title="חסר תנאי — הקלד או / וגם / בלי כדי לחבר את השולח לשאר החיפוש"
                    >?</b
                  >
                } @else {
                  <b [class]="'gs-t gs-' + (t.conn === 'or' ? 'or' : 'and')">{{ t.conn === 'or' ? L.or : L.and }}</b>
                }
              }
              @if (t.neg) {
                <b class="gs-t gs-not">{{ L.not }}</b>
              }
              @if (t.cap) {
                <st-cap-chip
                  [id]="t.cap"
                  size="sm"
                />
              } @else if (t.fk) {
                <span
                  class="gs-nlterm gs-nlfield"
                  [class.neg]="t.neg"
                  ><i class="gs-fk">{{ F[t.fk].label }}:</i>{{ t.w }}</span
                >
              } @else if (t.from) {
                <span
                  class="gs-nlterm gs-nlfrom"
                  [class.neg]="t.neg"
                  [class.miss]="t.miss"
                  ><div
                    st-avatar
                    [name]="P[t.from].name"
                    [letter]="P[t.from].letter"
                    [color]="P[t.from].color"
                    [size]="16"
                    [fontSize]="9"
                  ></div>
                  {{ P[t.from].name }}</span
                >
              } @else {
                <span
                  class="gs-nlterm"
                  [class.neg]="t.neg"
                  [class.miss]="t.miss"
                  >{{ t.w }}</span
                >
              }
            }
            @if (parsed().miss) {
              <span class="gs-misshint">הקלד <b>או</b> / <b>וגם</b> / <b>בלי</b> ליד השולח</span>
            }
          </div>
        }
        <div
          #res
          class="gs-results scroll"
          style="position:relative"
        >
          @if (loading()) {
            <st-skel-gs-rows [n]="6" />
          }
          @if (!loading() && !results().length) {
            <div class="gs-empty">לא נמצאו הודעות התואמות “{{ query() }}”</div>
          }
          @if (!loading()) {
            @for (r of inf.shown(); track r.msg.id; let i = $index) {
              <div
                class="gs-res"
                [class.gs-on]="i === kbdIndex()"
                (click)="pick.emit(r)"
                (mousemove)="i !== kbdIndex() && hover.emit(i)"
              >
                <div
                  st-avatar
                  [name]="r.chat.title"
                  [letter]="r.chat.letter"
                  [color]="r.chat.color"
                  [size]="42"
                ></div>
                <div class="gr-body">
                  <div class="gr-top">
                    <span class="gr-chat"
                      ><st-mhl
                        [text]="r.chat.title"
                        [terms]="chatTerms()"
                    /></span>
                    <span class="gr-app">{{ r.chat.app?.name }}</span>
                    <span class="gr-time">{{ r.day.date }} · {{ TZ(r.msg.t) }}</span>
                  </div>
                  <div class="gr-text">
                    <span class="gr-sender"
                      ><st-mhl
                        [text]="r.sender?.name?.split(' ')[0]"
                        [terms]="senderTerms()"
                      />:
                    </span>
                    @if (SRC[r.src]; as s) {
                      <span
                        class="gs-srcmark"
                        [title]="'ההתאמה נמצאה ' + s.t"
                        ><svg
                          st-icon
                          [name]="s.i"
                          [size]="12"
                        ></svg
                        >{{ s.l }}</span
                      >
                    }
                    @if (r.msg.attach && fileField()) {
                      <span
                        class="gs-file"
                        [title]="K[r.msg.attach.kind] || r.msg.attach.kind"
                        ><svg
                          st-icon
                          [name]="FI[r.msg.attach.kind] || 'file'"
                          [size]="12"
                        ></svg
                        ><span
                          class="gs-file-nm"
                          dir="auto"
                          ><st-mhl
                            [text]="r.msg.attach.name || K[r.msg.attach.kind] || r.msg.attach.kind"
                            [terms]="fnameTerms()" /></span
                      ></span>
                    }
                    @if (parsed().caps.length) {
                      <st-cap-tags
                        [ids]="parsed().caps"
                        [hay]="hay(r.msg)"
                      />
                    }
                    @if (!(r.msg.attach && r.text === r.msg.attach.name && fileField())) {
                      <span
                        class="gr-snip"
                        dir="auto"
                        ><st-mhl
                          [text]="r.text"
                          [terms]="parsed().pos"
                      /></span>
                    }
                  </div>
                </div>
              </div>
            }
            <st-inf-sentinel [inf]="inf"><st-skel-gs-rows [n]="2" /></st-inf-sentinel>
          }
        </div>
      </div>
    }`,
})
export class GlobalSearchPanelComponent implements OnDestroy {
  readonly query = input('');
  readonly parsed = input.required<NlParse>();
  readonly results = input<GsResult[]>([]);
  readonly kbdIndex = input(-1);
  readonly noApp = input(false);
  readonly pick = output<GsResult>();
  readonly hover = output<number>();
  private res = viewChild<ElementRef<HTMLElement>>('res');

  readonly L = NL_LABEL;
  readonly F = NL_FIELDS;
  readonly P = D.P;
  readonly K = KINDS;
  readonly FI = FILE_IC;
  readonly SRC = GS_SRC;
  readonly TZ = TZ;
  readonly loading = searchSkel(() => this.query());
  readonly inf = new Infinite<GsResult>(
    () => this.results(),
    () => this.query(),
    20,
  );
  private fterms = (fk: string) =>
    this.parsed()
      .fields.filter((t: any) => t.fk === fk && !t.neg)
      .map((t: any) => t.w);
  readonly chatTerms = computed(() => this.fterms('chat'));
  readonly senderTerms = computed(() => this.fterms('sender'));
  readonly fnameTerms = computed(() => this.fterms('fname'));
  readonly fileField = computed(() =>
    this.parsed().fields.some((t: any) => !t.neg && (t.fk === 'kind' || t.fk === 'fname')),
  );
  hay = (m: any) => stHay(m);

  constructor() {
    effect(() => {
      const k = this.kbdIndex(),
        box = this.res()?.nativeElement;
      if (!box || k < 0) return;
      const el = box.children[k] as HTMLElement;
      if (!el) return;
      if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop;
      else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight)
        box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight;
    });
  }
  ngOnDestroy(): void {
    this.inf.destroy();
  }
}
