import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Nick } from '@core/domain/nickname.util';
import { ToastService } from '@core/services/toast.service';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { NK_MAX } from '@features/layout/consts/nick-editor.consts';

/** Molecule · nickname editor popover (shared per nickname group). */
@Component({
  selector: 'st-nick-editor',
  standalone: true,
  imports: [FormsModule, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  template: ` <div
    stPortal
    #box
    class="nk-ed"
    [style.left.px]="pos().left"
    [style.top.px]="pos().top"
    (contextmenu)="$event.stopPropagation()"
  >
    <div class="nk-ed-t">
      {{ rec ? 'עריכת כינוי ל־' : 'כינוי ל־'
      }}<b
        ><bdi>{{ orig }}</bdi></b
      >
    </div>
    <div
      class="nk-inp"
      [class.err]="over()"
    >
      <input
        #inp
        [ngModel]="v()"
        (ngModelChange)="v.set($event)"
        dir="auto"
        placeholder="הקלד כינוי…"
        maxlength="64"
        (keydown.enter)="$event.preventDefault(); save()"
      />
      <span class="c">{{ t().length }}/{{ max }}</span>
    </div>
    @if (over()) {
      <div class="nk-help err">
        <span>עד {{ max }} תווים</span>
      </div>
    }
    @if (other()) {
      <div class="nk-warn">
        הכינוי הנוכחי
        <b
          >״<bdi>{{ rec!.nickname }}</bdi
          >״</b
        >
        ניתן ע״י {{ member(rec!.setBy) }} {{ when(rec!.setAt) }}. אם תשמור, הוא יוחלף אצל כל חברי הקבוצה.
      </div>
    }
    @if (dupId()) {
      <div class="nk-warn">
        ״<bdi>{{ t() }}</bdi
        >״ הוא כבר הכינוי של
        <b
          ><bdi>{{ origOf(dupId()!) }}</bdi></b
        >. עדיין אפשר לשמור.
      </div>
    }
    @if (!other() && !dupId() && !over()) {
      <div class="nk-help">
        <span class="nk-avs">
          @for (m of mem; track m.id) {
            <span
              [style.background]="m.color"
              [title]="m.name"
              >{{ m.name[0] }}</span
            >
          }</span
        ><span>יוצג לכל {{ group.members.length }} החברים ב״{{ group.name }}״</span>
      </div>
    }
    <div class="nk-acts">
      @if (rec) {
        <button
          class="nk-b x"
          (click)="remove()"
        >
          הסר כינוי
        </button>
      }
      <span style="flex:1"></span>
      <button
        class="nk-b g"
        (click)="closed.emit()"
      >
        ביטול
      </button>
      <button
        class="nk-b"
        [disabled]="over() || (!t() && !rec)"
        (click)="save()"
      >
        {{ dupId() ? 'שמור בכל זאת' : 'שמור' }}
      </button>
    </div>
  </div>`,
})
export class NickEditorComponent implements OnInit, AfterViewInit {
  readonly id = input.required<string>();
  readonly rect = input.required<DOMRect>();
  readonly closed = output<void>();
  private toast = inject(ToastService);
  private box = viewChild.required<ElementRef<HTMLElement>>('box');
  private inp = viewChild.required<ElementRef<HTMLInputElement>>('inp');

  readonly max = NK_MAX;
  readonly group = Nick.group;
  readonly mem = Nick.group.members.filter((m) => m.id !== Nick.me.id);
  rec = null as ReturnType<typeof Nick.rec>;
  orig = '';
  readonly v = signal('');
  readonly pos = signal({ left: -9999, top: -9999 });
  readonly t = computed(() => this.v().trim());
  readonly over = computed(() => this.t().length > NK_MAX);
  readonly same = computed(() => !!this.rec && this.t() === this.rec.nickname);
  readonly dupId = computed(() => (this.t() && !this.over() && !this.same() ? Nick.dup(this.id(), this.t()) : null));
  readonly other = computed(() => !!this.rec && this.rec.setBy !== Nick.me.id && !this.same() && !this.over());
  member = (aid: string) => Nick.member(aid).name;
  when = (ts: number) => Nick.when(ts);
  origOf = (id: string) => Nick.orig(id);

  ngOnInit(): void {
    this.rec = Nick.rec(this.id());
    this.orig = Nick.orig(this.id());
    this.v.set(this.rec ? this.rec.nickname : '');
  }
  ngAfterViewInit(): void {
    const el = this.box().nativeElement,
      w = el.offsetWidth,
      h = el.offsetHeight,
      rect = this.rect();
    let top = rect.bottom + 6;
    if (top + h > innerHeight - 8) top = Math.max(8, rect.top - h - 6);
    const left = Math.min(Math.max(8, rect.right - w), innerWidth - w - 8);
    setTimeout(() => {
      this.pos.set({ left, top });
      this.inp().nativeElement.focus();
      this.inp().nativeElement.select();
    });
  }
  @HostListener('window:mousedown', ['$event']) outside(e: MouseEvent) {
    if (!this.box().nativeElement.contains(e.target as Node)) this.closed.emit();
  }
  @HostListener('window:keydown.escape') esc() {
    this.closed.emit();
  }

  remove(): void {
    const id = this.id(),
      prev = Nick.remove(id);
    this.toast.push('הכינוי הוסר', 'check', { label: 'בטל', onClick: () => Nick.restore(id, prev) });
    this.closed.emit();
  }
  save(): void {
    const t = this.t();
    if (this.over()) return;
    if (!t || t === this.orig) {
      if (this.rec) this.remove();
      else this.closed.emit();
      return;
    }
    if (this.same()) {
      this.closed.emit();
      return;
    }
    Nick.set(this.id(), t);
    this.toast.push('הכינוי נשמר');
    this.closed.emit();
  }
}
