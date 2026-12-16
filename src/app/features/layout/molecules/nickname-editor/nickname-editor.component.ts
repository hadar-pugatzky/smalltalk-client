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
import { Nickname } from '@core/domain/nickname.util';
import { ToastService } from '@core/services/toast.service';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { NICKNAME_MAX } from '@features/layout/consts/nickname-editor.consts';

/** Molecule · nickname editor popover (shared per nickname group). */
@Component({
  selector: 'app-nickname-editor',
  standalone: true,
  imports: [FormsModule, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './nickname-editor.component.html',
  styleUrl: './nickname-editor.component.scss',
})
export class NicknameEditorComponent implements OnInit, AfterViewInit {
  public readonly $personId = input.required<string>({ alias: 'personId' });
  public readonly $rect = input.required<DOMRect>({ alias: 'rect' });
  public readonly closed = output<void>();
  private _toast = inject(ToastService);
  private _$box = viewChild.required<ElementRef<HTMLElement>>('box');
  private _$input = viewChild.required<ElementRef<HTMLInputElement>>('nicknameInput');

  public readonly max = NICKNAME_MAX;
  public readonly group = Nickname.group;
  public readonly teamMembers = Nickname.group.members.filter((member) => member.id !== Nickname.me.id);
  public record = null as ReturnType<typeof Nickname.record>;
  public original = '';
  public readonly $draft = signal('');
  public readonly $position = signal({ left: -9999, top: -9999 });
  public readonly $trimmed = computed(() => this.$draft().trim());
  public readonly $over = computed(() => this.$trimmed().length > NICKNAME_MAX);
  public readonly $same = computed(() => !!this.record && this.$trimmed() === this.record.nickname);
  public readonly $duplicateId = computed(() =>
    this.$trimmed() && !this.$over() && !this.$same() ? Nickname.isTaken(this.$personId(), this.$trimmed()) : null,
  );
  public readonly $other = computed(
    () => !!this.record && this.record.setBy !== Nickname.me.id && !this.$same() && !this.$over(),
  );
  public member = (analystId: string) => Nickname.member(analystId).name;
  public when = (timestamp: number) => Nickname.when(timestamp);
  public originalOf = (id: string) => Nickname.originalName(id);

  public ngOnInit(): void {
    this.record = Nickname.record(this.$personId());
    this.original = Nickname.originalName(this.$personId());
    this.$draft.set(this.record ? this.record.nickname : '');
  }
  public ngAfterViewInit(): void {
    const element = this._$box().nativeElement,
      width = element.offsetWidth,
      height = element.offsetHeight,
      rect = this.$rect();
    /* flip above the anchor when there is no room below */
    const top = rect.bottom + 6 + height > innerHeight - 8 ? Math.max(8, rect.top - height - 6) : rect.bottom + 6;
    const left = Math.min(Math.max(8, rect.right - width), innerWidth - width - 8);
    setTimeout(() => {
      this.$position.set({ left, top });
      this._$input().nativeElement.focus();
      this._$input().nativeElement.select();
    });
  }
  @HostListener('window:mousedown', ['$event']) public outside(event: MouseEvent) {
    if (!this._$box().nativeElement.contains(event.target as Node)) {
      this.closed.emit();
    }
  }
  @HostListener('window:keydown.escape') public escape() {
    this.closed.emit();
  }

  public remove(): void {
    const personId = this.$personId(),
      nicknameRecord = Nickname.remove(personId);
    this._toast.push('הכינוי הוסר', 'check', {
      label: 'בטל',
      onClick: () => Nickname.restore(personId, nicknameRecord),
    });
    this.closed.emit();
  }
  public save(): void {
    const text = this.$trimmed();
    if (this.$over()) {
      return;
    }
    if (!text || text === this.original) {
      if (this.record) {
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
    Nickname.set(this.$personId(), text);
    this._toast.push('הכינוי נשמר');
    this.closed.emit();
  }
}
