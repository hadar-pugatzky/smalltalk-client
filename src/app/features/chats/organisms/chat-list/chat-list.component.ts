import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { D } from '@core/data/corpus.db';
import { Nick } from '@core/domain/nickname.util';
import { mmSource } from '@core/domain/list-search.util';
import { AppStore } from '@core/state/app.store';
import { searchSkel, skelOwner } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightComponent } from '@shared/atoms/highlight/highlight.component';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SecInfoComponent } from '@shared/atoms/sec-info/sec-info.component';
import { SkelChatRowsComponent } from '@shared/molecules/skeletons/skel-chat-rows.component';
import { InfSentinelComponent, Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { ChatRowComponent } from '@features/chats/molecules/chat-row/chat-row.component';
import { SmartSumBarComponent } from '@features/smart-summary/organisms/smart-summary/ss-bar.component';
import { SmartSumPanelComponent } from '@features/smart-summary/organisms/smart-summary/ss-panel.component';
import { CxResultListComponent } from './cx-result-list.component';
import { NgTemplateOutlet } from '@angular/common';
import { Chat } from '@core/types/corpus.types';
import { SK_MS } from '@core/consts/skeleton-clock.consts';

/** Organism · the chats column: chats of the picked user, list search (chats → users → messages), sender drill-down, smart summary. */
@Component({
  selector: 'st-chat-list',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    HighlightComponent,
    SkelComponent,
    SecInfoComponent,
    SkelChatRowsComponent,
    InfSentinelComponent,
    ChatRowComponent,
    SmartSumBarComponent,
    SmartSumPanelComponent,
    CxResultListComponent,
    NgTemplateOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './chat-list.component.scss',
  templateUrl: './chat-list.component.html',
})
export class ChatListComponent implements OnDestroy {
  readonly store = inject(AppStore);
  private scrollRef = viewChild<ElementRef<HTMLElement>>('scroll');

  readonly s = computed(() => this.store.st());
  readonly chats = computed(() => this.store.visibleChats());
  readonly filter = signal<'all' | 'unread' | 'groups'>('all');
  readonly q = computed(() => this.s().listSearch.trim().toLowerCase());
  readonly subj = computed<any>(() => (this.s().subjectId ? D.subjectById[this.s().subjectId!] : null));
  readonly noApp = computed(() => this.s().appId === 'none');
  private qLoading = searchSkel(() => this.s().listSearch);
  readonly loading = computed(
    () =>
      skelOwner(
        'chats',
        this.s().subjectId + '|' + this.s().appId + '|' + this.filter() + '|' + JSON.stringify(this.s().range || null),
        SK_MS.chats,
      ) || this.qLoading(),
  );
  readonly pins = computed(() => this.s().pinChats || []);
  readonly nick = Nick;
  nickHidden = () => {
    Nick.version();
    return Nick.inGroup && !Nick.show;
  };

  readonly chatMatches = computed(() => {
    let list = this.chats();
    const f = this.filter(),
      q = this.q(),
      pins = this.pins();
    if (f === 'unread') list = list.filter((c) => c.unread > 0);
    else if (f === 'groups') list = list.filter((c) => c.type === 'group');
    if (q) list = list.filter((c) => c.title.toLowerCase().includes(q) || c.preview.toLowerCase().includes(q));
    const rank = (c: Chat) => {
      const i = pins.indexOf(c.id);
      return i < 0 ? 1e6 : i;
    };
    return list.slice().sort((a, b) => rank(a) - rank(b));
  });
  readonly nPinned = computed(() => this.chatMatches().filter((c) => this.pins().includes(c.id)).length);
  readonly msgMatches = computed(() => {
    const q = this.q();
    if (!q) return [];
    const out: any[] = [];
    this.chats().forEach((c) =>
      c.days.forEach((d) =>
        d.msgs.forEach((m) => {
          const src = mmSource(m, q);
          if (src) out.push({ chat: c, msg: m, day: d, sender: D.P[m.sender], text: src.text, src });
        }),
      ),
    );
    return out;
  });
  readonly secShut = signal<Record<string, boolean>>({});
  readonly senderView = signal<string | null>(null);
  readonly svDir = signal('');
  private resTop = 0;
  readonly userMatches = computed(() => {
    const q = this.q();
    if (!q) return [];
    const cnt = new Map<string, number>(),
      subj = this.subj(),
      chats = this.chats();
    chats.forEach((c) => c.days.forEach((d) => d.msgs.forEach((m) => cnt.set(m.sender, (cnt.get(m.sender) || 0) + 1))));
    const ids = new Set<string>();
    chats.forEach((c) => (c.participants || []).forEach((p) => ids.add(p)));
    return [...ids]
      .map((id) => ({ id, p: D.P[id] as any, n: cnt.get(id) || 0 }))
      .filter(
        (u) =>
          u.p &&
          (subj ? u.p.name !== subj.name : true) &&
          ((u.p.name || '').toLowerCase().includes(q) ||
            (u.p.phone || '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '\u0000')),
      )
      .sort((a, b) => b.n - a.n);
  });
  readonly senderMsgs = computed(() => {
    const sv = this.senderView();
    if (!sv) return [];
    const out: any[] = [];
    this.chats().forEach((c) =>
      c.days.forEach((d) =>
        d.msgs.forEach((m: any) => {
          if (m.sender === sv)
            out.push({ chat: c, msg: m, day: d, text: m.text || m.tr || (m.attach ? m.attach.name : '') });
        }),
      ),
    );
    return out.reverse();
  });
  readonly sv = computed<any>(() => (this.senderView() ? D.P[this.senderView()!] : null));
  readonly svLoading = computed(() => skelOwner('sv', this.senderView(), 750) && !!this.sv());
  private infKey = computed(
    () =>
      (this.s().subjectId || '') +
      '|' +
      this.s().appId +
      '|' +
      this.q() +
      '|' +
      this.filter() +
      '|' +
      JSON.stringify(this.s().range || null),
  );
  readonly chatInf = new Infinite<Chat>(
    () => this.chatMatches(),
    () => this.infKey(),
    20,
  );
  readonly userInf = new Infinite<any>(
    () => this.userMatches(),
    () => this.infKey(),
    5,
    10,
  );
  readonly msgInf = new Infinite<any>(
    () => this.msgMatches(),
    () => this.infKey(),
    15,
  );
  readonly svInf = new Infinite<any>(
    () => this.senderMsgs(),
    () => this.infKey() + '|' + this.senderView(),
    20,
  );
  // sections load in order; a collapsed section counts as done so the next one starts loading
  readonly showUsers = computed(() => !this.chatInf.more() || (!!this.q() && !!this.secShut()['chats']));
  readonly showMsgs = computed(() => this.showUsers() && (!this.userInf.more() || !!this.secShut()['users']));

  // smart summary
  readonly ssDays = computed(() => this.s().smartSum || 0);
  readonly ssOn = computed(() => this.ssDays() > 0 && !this.sv() && !this.loading());
  readonly ssOpen = signal<Set<string>>(new Set());
  readonly ssOpenN = computed(() => this.chatMatches().filter((c) => this.ssOpen().has(c.id)).length);
  private kbdScroll: string | null = null;

  constructor() {
    effect(() => {
      this.s().subjectId;
      this.s().appId;
      this.s().listSearch;
      untracked(() => {
        this.svDir.set('');
        this.senderView.set(null);
      });
    });
    effect(() => {
      this.s().subjectId;
      this.s().appId;
      this.ssDays();
      untracked(() => this.ssOpen.set(new Set()));
    });
    effect(() => {
      const id = this.s().activeChat;
      if (!this.kbdScroll || id !== this.kbdScroll) return;
      this.kbdScroll = null;
      requestAnimationFrame(() => {
        const sc = this.scrollRef()?.nativeElement,
          el = sc && (sc.querySelector('[data-chat-id="' + id + '"]') as HTMLElement);
        if (!sc || !el) return;
        const sr = sc.getBoundingClientRect(),
          er = el.getBoundingClientRect();
        const nx = el.nextElementSibling,
          pb = nx && nx.classList.contains('ss-panel') ? nx.getBoundingClientRect().bottom : er.bottom;
        if (er.top < sr.top) sc.scrollTop += er.top - sr.top - 4;
        else if (pb > sr.bottom) sc.scrollTop += Math.min(pb - sr.bottom + 4, er.top - sr.top - 4);
      });
    });
  }

  setSenderView(id: string | null): void {
    const sc = this.scrollRef()?.nativeElement;
    if (id) {
      this.svDir.set('fwd');
      if (sc) this.resTop = sc.scrollTop;
    } else this.svDir.set('back');
    this.senderView.set(id);
    requestAnimationFrame(() => {
      const el = this.scrollRef()?.nativeElement;
      if (el) el.scrollTop = id ? 0 : this.resTop;
    });
  }
  togSec(k: string, anchor: Element | null): void {
    this.secShut.update((o) => ({ ...o, [k]: !o[k] }));
    requestAnimationFrame(() => {
      const sc = this.scrollRef()?.nativeElement;
      if (!sc || !anchor) return;
      const d = anchor.getBoundingClientRect().top - sc.getBoundingClientRect().top;
      if (d < 0) sc.scrollTop += d;
    });
  }
  ssToggle(id: string, v?: boolean): void {
    this.ssOpen.update((s) => {
      const n = new Set(s);
      (v === undefined ? !n.has(id) : v) ? n.add(id) : n.delete(id);
      return n;
    });
  }
  ssAll(v: boolean): void {
    this.ssOpen.set(v ? new Set(this.chatMatches().map((c) => c.id)) : new Set());
  }

  @HostListener('window:keydown', ['$event']) onKey(e: KeyboardEvent): void {
    if (this.s().cxRan) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable))
      return;
    const list = this.chatMatches();
    if (!(this.subj() && !this.q() && !this.sv()) || !list.length) return;
    const i = list.findIndex((c) => c.id === this.s().activeChat);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const j = i < 0 ? 0 : Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
      this.kbdScroll = list[j].id;
      this.store.dispatch({ type: 'OPEN_CHAT', chatId: list[j].id });
    } else if (this.ssOn() && i >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      this.ssToggle(list[i].id, e.key === 'ArrowLeft');
    }
  }
  setSearch(v: string): void {
    this.store.dispatch({ type: 'SET', listSearch: v });
  }
  ngOnDestroy(): void {
    [this.chatInf, this.userInf, this.msgInf, this.svInf].forEach((x) => x.destroy());
  }
}
