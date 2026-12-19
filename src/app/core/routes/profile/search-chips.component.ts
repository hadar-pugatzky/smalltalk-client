import { Component, ChangeDetectionStrategy, computed, effect, inject, input, untracked } from '@angular/core';
import { knownChat } from '@core/domain/chat-lookup.util';
import { expressionTokens, fieldValuesOf } from '@core/domain/query.engine';
import { ChatsStore } from '@core/state/chats.store';
import { PeopleStore } from '@core/state/people.store';

/** Atom · query expression chips */
@Component({
  selector: 'app-search-chips',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './search-chips.component.scss',
  templateUrl: './search-chips.component.html',
})
export class SearchChipsComponent {
  public readonly $search = input.required<any>({ alias: 'search' });
  public readonly $tokens = computed(() => expressionTokens(this.$search().tree));
  private readonly _chatsStore = inject(ChatsStore);
  private readonly _peopleStore = inject(PeopleStore);

  constructor() {
    /* the people and chats the search names, so that their chips can show a name */
    effect(() => {
      const tree = this.$search().tree;
      untracked(() => {
        void this._peopleStore.ensure(fieldValuesOf(tree, 'sender')).catch(() => undefined);
        fieldValuesOf(tree, 'chat')
          .filter((id) => !knownChat(id))
          .forEach((id) => void this._chatsStore.loadOne(id).catch(() => null));
      });
    });
  }
}
