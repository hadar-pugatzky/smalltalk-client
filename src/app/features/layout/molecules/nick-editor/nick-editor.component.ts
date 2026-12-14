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
  templateUrl: './nick-editor.component.html',
  styleUrl: './nick-editor.component.scss',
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
