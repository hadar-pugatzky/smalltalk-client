import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom, from, lastValueFrom, mergeMap } from 'rxjs';
import { ALERT_REQUESTS_AT_ONCE, ALERTS_PAGE_SIZE, OLDER_ALERTS_PAGE_SIZE } from '../consts/alerts.consts';
import { toAlert, withNewestPage } from '../domain/alerts.util';
import { toMessage, toSender } from '../domain/api-shape.util';
import { runnableTree } from '../domain/complex-request.util';
import { allTerms } from '../domain/query.engine';
import { AlertService } from '../services/alert.service';
import { SearchService } from '../services/search.service';
import { ToastService } from '../services/toast.service';
import { Alert, AlertMatch, AlertMatches } from '../types/alerts.types';
import { QueryGroup } from '../types/query.types';
import { CallState } from '../types/search.types';
import { AlertRulesStore } from './alert-rules.store';
import { ChatsStore } from './chats.store';
import { PeopleStore } from './people.store';
import { PermissionsStore } from './permissions.store';

type AlertsState = {
  /** newest first */
  alerts: Alert[];
  matches: AlertMatches;
  /** on the server, loaded here or not */
  unseenCount: number;
  /** older alerts are still being loaded */
  hasMore: boolean;
  callState: CallState;
};

/** The user's alerts (`/alert`), all of them, and the messages that caused the ones on screen. */
export const AlertsStore = signalStore(
  { providedIn: 'root' },
  withState<AlertsState>({ alerts: [], matches: {}, unseenCount: 0, hasMore: false, callState: 'init' }),
  withMethods(
    (
      store,
      alertService = inject(AlertService),
      searchService = inject(SearchService),
      toastService = inject(ToastService),
      alertRulesStore = inject(AlertRulesStore),
      chatsStore = inject(ChatsStore),
      peopleStore = inject(PeopleStore),
      permissionsStore = inject(PermissionsStore),
    ) => {
      /** what is being looked for or saved; an answer read before the last tick was saved is out of date */
      const requested = { alertIds: new Set<string>(), savingIds: new Set<string>(), ticks: 0, isLoadingOlder: false };

      /** Runs `task` for every item, a few at a time. */
      const forEachLimited = <Item>(items: Item[], task: (item: Item) => Promise<void>): Promise<void> =>
        lastValueFrom(from(items).pipe(mergeMap(task, ALERT_REQUESTS_AT_ONCE)), { defaultValue: undefined });

      const setMatch = (alertId: string, match: AlertMatch | null): void =>
        patchState(store, { matches: { ...store.matches(), [alertId]: match } });

      /** The API names the rule and the chat, not the message: it is the newest one then that the rule matches. */
      const findMatch = async ({ id, ruleName, chatId, createdAt }: Alert): Promise<void> => {
        const rule = alertRulesStore.rules().find(({ name }) => name === ruleName);
        const tree = rule && (runnableTree(rule.tree) as QueryGroup | null);
        const [message] = await Promise.all([
          tree ? firstValueFrom(searchService.newestMatch(chatId, tree, createdAt)) : null,
          chatsStore.chatById(chatId) ?? chatsStore.loadOne(chatId),
        ]);
        if (!tree || !message) {
          setMatch(id, null);
          return;
        }
        await peopleStore.ensure([message.from.user_id]);
        peopleStore.addMissing([toSender(message)]);
        const text = message.content.toLowerCase();
        setMatch(id, {
          message: toMessage(message, null),
          matchedWords: allTerms(tree).filter((word) => text.includes(word.toLowerCase())),
        });
      };

      const findMatches = async (alerts: Alert[]): Promise<void> => {
        const waiting = alerts.filter(({ id }) => !(id in store.matches()) && !requested.alertIds.has(id));
        waiting.forEach(({ id }) => requested.alertIds.add(id));
        const isKnown = ({ ruleName }: Alert): boolean => alertRulesStore.rules().some(({ name }) => name === ruleName);
        if (!waiting.every(isKnown)) {
          await alertRulesStore.load();
        }
        const isRulesFailed = typeof alertRulesStore.callState() === 'object';
        await forEachLimited(waiting, async (alert) => {
          /* one that could not be read is asked for again by the next refresh */
          if (!isRulesFailed) {
            await findMatch(alert).catch(() => undefined);
          }
          requested.alertIds.delete(alert.id);
        });
      };

      const readPage = async (skip: number, limit: number): Promise<Alert[]> => {
        const page = await firstValueFrom(alertService.list(skip, limit));
        return page.map((alert) => toAlert(alert, permissionsStore.email()));
      };

      const showSeen = (ids: string[], isSeen: boolean): void =>
        patchState(store, {
          alerts: store.alerts().map((alert) => (ids.includes(alert.id) ? { ...alert, isSeen } : alert)),
          unseenCount: Math.max(0, store.unseenCount() + (isSeen ? -ids.length : ids.length)),
        });

      const loadOlder = async (): Promise<void> => {
        if (!store.hasMore() || requested.isLoadingOlder) {
          return;
        }
        requested.isLoadingOlder = true;
        const skip = store.alerts().length;
        try {
          const page = await readPage(skip, OLDER_ALERTS_PAGE_SIZE);
          const loadedIds = new Set(store.alerts().map((alert) => alert.id));
          /* a refresh may have started the list over meanwhile: this page would leave a gap */
          if (loadedIds.size >= skip) {
            patchState(store, {
              alerts: [...store.alerts(), ...page.filter((alert) => !loadedIds.has(alert.id))],
              hasMore: page.length === OLDER_ALERTS_PAGE_SIZE,
            });
          }
        } catch {
          /* the next refresh tries again */
          return;
        } finally {
          requested.isLoadingOlder = false;
        }
        await loadOlder();
      };

      return {
        /** Looks for the messages of these alerts; the ones already found are skipped. */
        findMatches,
        /** Reads the unseen count again and, when `isListShown`, the newest alerts. */
        async refresh(isListShown: boolean): Promise<void> {
          const { ticks } = requested;
          /* only the first time: an empty list must not blink with every poll */
          if (isListShown && store.callState() === 'init') {
            patchState(store, { callState: 'loading' });
          }
          try {
            const [unseenCount, newest] = await Promise.all([
              firstValueFrom(alertService.unseenCount()),
              isListShown ? readPage(0, ALERTS_PAGE_SIZE) : null,
            ]);
            const isOutdated = requested.ticks !== ticks || requested.savingIds.size > 0;
            if (isOutdated && store.callState() === 'loaded') {
              return;
            }
            patchState(store, { unseenCount });
            if (newest) {
              const alerts = withNewestPage(store.alerts(), newest);
              /* the list started over: the older ones are read again */
              const isMoreLeft = alerts === newest ? newest.length === ALERTS_PAGE_SIZE : store.hasMore();
              patchState(store, { alerts, hasMore: isMoreLeft, callState: 'loaded' });
              void loadOlder();
            }
          } catch (error) {
            /* loaded alerts stay on screen */
            if (isListShown && !store.alerts().length) {
              patchState(store, { callState: { error: String(error) } });
            }
          }
        },
        /** Shown at once; the ones the server refuses are undone, with a toast. */
        async setSeen(ids: string[], isSeen: boolean): Promise<void> {
          /* one save at a time for each: two of them could reach the server in the wrong order */
          const changedIds = store
            .alerts()
            .filter((alert) => ids.includes(alert.id) && alert.isSeen !== isSeen && !requested.savingIds.has(alert.id))
            .map(({ id }) => id);
          if (!changedIds.length) {
            return;
          }
          showSeen(changedIds, isSeen);
          changedIds.forEach((id) => requested.savingIds.add(id));
          const refusedIds: string[] = [];
          await forEachLimited(changedIds, async (id) => {
            await firstValueFrom(alertService.setSeen(id, isSeen)).catch(() => refusedIds.push(id));
          });
          if (refusedIds.length) {
            showSeen(refusedIds, !isSeen);
            toastService.push('עדכון ההתראה נכשל', 'info');
          }
          changedIds.forEach((id) => requested.savingIds.delete(id));
          requested.ticks += 1;
        },
      };
    },
  ),
);
