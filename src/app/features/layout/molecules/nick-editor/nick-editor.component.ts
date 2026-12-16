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
  selector: 'app-nick-editor',
  standalone: true,
  imports: [FormsModule, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './nick-editor.component.html',
  styleUrl: './nick-editor.component.scss',
})
export class NickEditorComponent implements OnInit, AfterViewInit {
  public readonly $id = input.required<string>({ alias: 'id' });
  public readonly $rect = input.required<DOMRect>({ alias: 'rect' });
  public readonly closed = output<void>();
  private _toast = inject(ToastService);
  private _$box = viewChild.required<ElementRef<HTMLElement>>('box');
  private _$inp = viewChild.required<ElementRef<HTMLInputElement>>('inp');

  public readonly max = NK_MAX;
  public readonly group = Nick.group;
  public readonly mem = Nick.group.members.filter((m) => m.id !== Nick.me.id);
  public rec = null as ReturnType<typeof Nick.rec>;
  public orig = '';
  public readonly $v = signal('');
  public readonly $pos = signal({ left: -9999, top: -9999 });
  public readonly $t = computed(() => this.$v().trim());
  public readonly $over = computed(() => this.$t().length > NK_MAX);
  public readonly $same = computed(() => !!this.rec && this.$t() === this.rec.nickname);
  public readonly $dupId = computed(() =>
    this.$t() && !this.$over() && !this.$same() ? Nick.dup(this.$id(), this.$t()) : null,
  );
  public readonly $other = computed(
    () => !!this.rec && this.rec.setBy !== Nick.me.id && !this.$same() && !this.$over(),
  );
  public member = (aid: string) => Nick.member(aid).name;
  public when = (ts: number) => Nick.when(ts);
  public origOf = (id: string) => Nick.orig(id);

  public ngOnInit(): void {
    this.rec = Nick.rec(this.$id());
    this.orig = Nick.orig(this.$id());
    this.$v.set(this.rec ? this.rec.nickname : '');
  }
  public ngAfterViewInit(): void {
    const el = this._$box().nativeElement,
      w = el.offsetWidth,
      h = el.offsetHeight,
      rect = this.$rect();
    /* flip above the anchor when there is no room below */
    const top = rect.bottom + 6 + h > innerHeight - 8 ? Math.max(8, rect.top - h - 6) : rect.bottom + 6;
    const left = Math.min(Math.max(8, rect.right - w), innerWidth - w - 8);
    setTimeout(() => {
      this.$pos.set({ left, top });
      this._$inp().nativeElement.focus();
      this._$inp().nativeElement.select();
    });
  }
  @HostListener('window:mousedown', ['$event']) public outside(e: MouseEvent) {
    if (!this._$box().nativeElement.contains(e.target as Node)) {
      this.closed.emit();
    }
  }
  @HostListener('window:keydown.escape') public esc() {
    this.closed.emit();
  }

  public remove(): void {
    const id = this.$id(),
      prev = Nick.remove(id);
    this._toast.push('הכינוי הוסר', 'check', { label: 'בטל', onClick: () => Nick.restore(id, prev) });
    this.closed.emit();
  }
  public save(): void {
    const t = this.$t();
    if (this.$over()) {
      return;
    }
    if (!t || t === this.orig) {
      if (this.rec) {
        this.remove();
      } else {
        this.closed.emit();
      }
      return;
    }
    if (this.$same()) {
      this.closed.emit();
      return;
    }
    Nick.set(this.$id(), t);
    this._toast.push('הכינוי נשמר');
    this.closed.emit();
  }
}
