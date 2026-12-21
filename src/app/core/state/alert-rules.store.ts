import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { APP_NONE } from '../consts/apps.consts';
import { toChatSummary } from '../domain/api-shape.util';
import { AlertRuleService } from '../services/alert-rule.service';
import { ChatroomService } from '../services/chatroom.service';
import { ToastService } from '../services/toast.service';
import { AlertRule, AlertRuleFields, AlertRuleSaveResult } from '../types/alert-rules.types';
import { ChatSummary } from '../types/chat.types';
import { CallState } from '../types/search.types';
import { AppsStore } from './apps.store';
import { PeopleStore } from './people.store';
import { PermissionsStore } from './permissions.store';
import { SavedSearchesStore } from './saved-searches.store';

type AlertRulesState = {
  /** newest first */
  rules: AlertRule[];
  callState: CallState;
  /** the chats of the app a rule is being written for, to pick people and chats from */
  chats: ChatSummary[];
  chatsAppId: string;
};

/** The user's alert rules (`/alert-rule`), loaded when their page opens. */
export const AlertRulesStore = signalStore(
  { providedIn: 'root' },
  withState<AlertRulesState>({ rules: [], callState: 'init', chats: [], chatsAppId: '' }),
  withComputed(
    (store, permissionsStore = inject(PermissionsStore), savedSearchesStore = inject(SavedSearchesStore)) => ({
      /** The colleagues the client knows of, to suggest: the API has no list of them. */
      knownEmails: computed(() =>
        [
          ...new Set([
            ...savedSearchesStore.entities().flatMap((savedSearch) => savedSearch.admins),
            ...store.rules().flatMap((rule) => [rule.createdBy, ...rule.recipients, ...rule.editors]),
          ]),
        ]
          .filter((email) => email !== permissionsStore.email())
          .sort(),
      ),
    }),
  ),
  withMethods(
    (
      store,
      alertRuleService = inject(AlertRuleService),
      chatroomService = inject(ChatroomService),
      toastService = inject(ToastService),
      appsStore = inject(AppsStore),
      peopleStore = inject(PeopleStore),
      permissionsStore = inject(PermissionsStore),
    ) => {
      /** the rules whose switch is being saved */
      const savingIds = new Set<string>();
      const load = async (): Promise<void> => {
        patchState(store, { callState: 'loading' });
        try {
          patchState(store, { rules: await firstValueFrom(alertRuleService.list()), callState: 'loaded' });
        } catch (error) {
          patchState(store, { callState: { error: String(error) } });
        }
      };
      return {
        load,
        /** the creator and the editors change a rule; only the creator deletes it */
        canEdit: (rule: AlertRule): boolean => [rule.createdBy, ...rule.editors].includes(permissionsStore.email()),
        isCreator: (rule: AlertRule): boolean => rule.createdBy === permissionsStore.email(),
        /** Creates the rule, or changes the one with this id. */
        async save(id: string | null, fields: AlertRuleFields): Promise<AlertRuleSaveResult> {
          try {
            const isRenamed = store.rules().find((rule) => rule.id === id)?.name !== fields.name;
            if (isRenamed && (await firstValueFrom(alertRuleService.isNameTaken(fields.name)))) {
              return 'nameTaken';
            }
            const saved = await firstValueFrom(
              id ? alertRuleService.edit(id, fields) : alertRuleService.create(fields),
            );
            await load();
            return saved ? 'saved' : 'failed';
          } catch {
            return 'failed';
          }
        },
        /** Shows the switch at once; put back, with a toast, when the server refuses. */
        async setActive({ id }: AlertRule, isActive: boolean): Promise<void> {
          const show = (isShownActive: boolean): void =>
            patchState(store, {
              rules: store.rules().map((rule) => (rule.id === id ? { ...rule, isActive: isShownActive } : rule)),
            });
          /* one save at a time: two of them could reach the server in the wrong order */
          if (savingIds.has(id)) {
            return;
          }
          savingIds.add(id);
          show(isActive);
          try {
            if (!(await firstValueFrom(alertRuleService.setActive(id, isActive)))) {
              throw new Error('No such alert rule');
            }
            toastService.push(isActive ? 'ההתראה הופעלה' : 'ההתראה כובתה', 'bell');
          } catch {
            show(!isActive);
            toastService.push('שינוי מצב ההתראה נכשל', 'info');
          } finally {
            savingIds.delete(id);
          }
        },
        async remove({ id, name }: AlertRule): Promise<void> {
          try {
            await firstValueFrom(alertRuleService.remove(name));
            patchState(store, { rules: store.rules().filter((rule) => rule.id !== id) });
            toastService.push('ההתראה נמחקה', 'trash');
          } catch {
            toastService.push('מחיקת ההתראה נכשלה', 'info');
          }
        },
        /** Every chat of the app and its people, whatever the picked dates are. */
        async loadChats(appId: string): Promise<void> {
          if (appId === store.chatsAppId()) {
            return;
          }
          patchState(store, { chats: [], chatsAppId: appId });
          try {
            const rooms = (await firstValueFrom(chatroomService.list({ from: null, to: null }))).filter(
              (room) => room.application === appId,
            );
            await peopleStore.ensure(rooms.flatMap((room) => room.all_users));
            if (store.chatsAppId() === appId) {
              const app = appsStore.appById(appId) ?? APP_NONE;
              patchState(store, {
                chats: rooms.map((room) => ({
                  ...toChatSummary(room, app, undefined, undefined),
                  preview: '',
                  lastSender: { id: '', name: '' },
                })),
              });
            }
          } catch {
            if (store.chatsAppId() === appId) {
              patchState(store, { chatsAppId: '' });
            }
            toastService.push('טעינת הצ׳אטים לבחירה נכשלה', 'info');
          }
        },
      };
    },
  ),
);
