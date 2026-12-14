import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range, skW } from '@core/ui-state/skeleton-clock.util';
import { SK_BUB } from '@shared/consts/skeletons.consts';

/** Molecules · skeleton layouts for each pane (chat rows, users, messages, facets, global-search rows). */

@Component({
  selector: 'st-skel-chat-rows',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@for (i of rows(); track i) {
    <div class="chat-row sk-row">
      <span
        st-skel
        [w]="49"
        [h]="49"
        circle
      ></span>
      <div class="sk-lines">
        <div class="sk-l">
          <span
            st-skel
            [w]="skW(i, ['58%', '44%', '68%', '50%'])"
            [h]="13"
          ></span
          ><span class="g"></span
          ><span
            st-skel
            [w]="34"
            [h]="10"
          ></span>
        </div>
        <div class="sk-l">
          <span
            st-skel
            [w]="16"
            [h]="16"
            [r]="4"
          ></span
          ><span
            st-skel
            [w]="skW(i, ['72%', '86%', '60%', '78%'])"
            [h]="11"
          ></span>
          @if (badge() && i % 3 === 0) {
            <span
              st-skel
              [w]="20"
              [h]="18"
              [r]="9"
            ></span>
          }
        </div>
      </div>
    </div>
  }`,
})
export class SkelChatRowsComponent {
  readonly n = input(8);
  readonly badge = input(false, { transform: (v: any) => v === '' || !!v });
  readonly rows = computed(() => range(this.n()));
  readonly skW = skW;
}

@Component({
  selector: 'st-skel-subject-rows',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@for (i of rows(); track i) {
    <div class="sk-su">
      <span
        st-skel
        [w]="14"
        [h]="14"
        circle
      ></span
      ><span
        st-skel
        [w]="34"
        [h]="34"
        circle
      ></span>
      <span class="sk-b"
        ><span
          st-skel
          [w]="skW(i, ['62%', '48%', '70%', '55%'])"
          [h]="12"
        ></span
        ><span
          st-skel
          w="40%"
          [h]="10"
        ></span
        ><span
          st-skel
          [w]="skW(i, ['85%', '55%', '70%', '38%'])"
          [h]="5"
          [r]="3"
        ></span
      ></span>
      <span
        st-skel
        [w]="30"
        [h]="26"
        [r]="7"
      ></span>
    </div>
  }`,
})
export class SkelSubjectRowsComponent {
  readonly n = input(7);
  readonly rows = computed(() => range(this.n()));
  readonly skW = skW;
}
@Component({
  selector: 'st-skel-messages',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `<div class="sk-conv">
    <div class="sk-day">
      <span
        st-skel
        [w]="92"
        [h]="24"
        [r]="8"
      ></span>
    </div>
    @for (i of rows(); track i) {
      @if (i === half()) {
        <div class="sk-day">
          <span
            st-skel
            [w]="76"
            [h]="24"
            [r]="8"
          ></span>
        </div>
      }
      <div [class]="'msg-row ' + bub(i).dir">
        <div
          class="sk-bub"
          [style.width.px]="bub(i).w"
          style="max-width:100%"
        >
          @for (w of bub(i).lines; track $index) {
            <span
              st-skel
              [w]="w"
              [h]="11"
            ></span>
          }
          <span
            st-skel
            [w]="38"
            [h]="9"
            style="align-self:flex-start;margin-top:2px"
          ></span>
        </div>
      </div>
    }
  </div>`,
})
export class SkelMessagesComponent {
  readonly n = input(7);
  readonly rows = computed(() => range(this.n()));
  readonly half = computed(() => Math.ceil(this.n() / 2));
  bub = (i: number) => SK_BUB[i % SK_BUB.length];
}

@Component({
  selector: 'st-skel-facets',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@for (g of grp(); track g) {
    <div class="sk-fgrp">
      <div class="sk-fhead">
        <span
          st-skel
          [w]="15"
          [h]="15"
          [r]="4"
        ></span
        ><span
          st-skel
          [w]="skW(g, [88, 72, 104, 64])"
          [h]="12"
        ></span
        ><span style="flex:1"></span
        ><span
          st-skel
          [w]="22"
          [h]="14"
          [r]="7"
        ></span>
      </div>
      @for (i of optsOf(g); track i) {
        <div class="sk-fopt">
          <span
            st-skel
            [w]="15"
            [h]="15"
            [r]="4"
          ></span
          ><span
            st-skel
            [w]="skW(i + g, ['54%', '68%', '40%', '60%'])"
            [h]="11"
          ></span
          ><span class="g"></span
          ><span
            st-skel
            [w]="24"
            [h]="10"
          ></span>
        </div>
      }
    </div>
  }`,
})
export class SkelFacetsComponent {
  readonly groups = input(4);
  readonly opts = input(4);
  readonly skW = skW;
  readonly grp = computed(() => range(this.groups()));
  optsOf = (g: number) => range(this.opts() - (g % 2));
}

@Component({
  selector: 'st-skel-gs-rows',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@for (i of rows(); track i) {
    <div class="gs-res sk-row">
      <span
        st-skel
        [w]="42"
        [h]="42"
        circle
      ></span>
      <div class="sk-lines">
        <div class="sk-l">
          <span
            st-skel
            [w]="skW(i, ['46%', '34%', '52%', '40%'])"
            [h]="12"
          ></span
          ><span class="g"></span
          ><span
            st-skel
            [w]="40"
            [h]="10"
          ></span>
        </div>
        <span
          st-skel
          [w]="skW(i, ['82%', '66%', '90%', '58%'])"
          [h]="11"
        ></span>
      </div>
    </div>
  }`,
})
export class SkelGsRowsComponent {
  readonly n = input(6);
  readonly rows = computed(() => range(this.n()));
  readonly skW = skW;
}

export const SKELETONS = [
  SkelChatRowsComponent,
  SkelSubjectRowsComponent,
  SkelMessagesComponent,
  SkelFacetsComponent,
  SkelGsRowsComponent,
] as const;
