# Remove the corpus — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The client no longer downloads the whole dataset at startup. Every view loads only what it shows from per-resource
endpoints, and `corpus` / `GET /api/v1/bootstrap` / the server's `modules/corpus` are gone.

**Architecture:** The server serves resources from `watson` (read-only) in the shapes the client already renders (`AppSource`,
`Person`, `Subject`, `Chat` without `days`, `ChatDay`), reusing the labelling code in `modules/corpus/utils/` after
moving it to `src/shared/utils/`. Every response that mentions people sideloads them (`people: Record<string, Person>`).
On the client, one root signal store per resource replaces one global object; plain utilities that read `corpus` get
what they need as arguments.

**Tech Stack:** NestJS 11 + Mongoose (server), Angular 19 signals + `@ngrx/signals` (client).

**Spec:** none written. The requirement is the server CLAUDE.md section "The bootstrap bridge is temporary" (per-resource
endpoints loaded by stores, bridge deleted at the end, nothing left of it) plus the decisions below.

## Decisions (review these first)

1. **Display shapes stay.** The server keeps producing the client's shapes (Hebrew relative day labels, `HH:MM` in
   UTC+3, previews, avatar colors), so components change their data source, not their templates.
2. **Messages are paged per chat**, newest page first, 50 per page, grouped in `ChatDay`s by the server. The client merges
   pages by `ChatDay.iso`.
3. **"Out" side per selected user.** `GET .../messages?ownerId=` sets `dir: 'out'` on that user's messages. `assignOwner`
   and `ownerOf` go away.
4. **Search returns records, not ids**, so results no longer need the chat loaded on the client.
5. ~~**Generated text is dropped from search.**~~ **Reversed by the user (2026-12-16), see Amendments A1.** `enrichCorpus` (fake voice transcripts and file text) and
   `generatedTextMatches` are deleted. The file viewer keeps generating its preview content per attachment, on demand.
   This answers the open "do real voice transcripts exist?" question for now: no transcripts until the server has them.
6. **Queues show no items.** `QueueModel.itemsOf` scanned every message. Queues belong to `smalltalk-alerts`, which does
   not exist, so `itemsOf` returns `[]` and the queue UI stays. Notifications are already empty.
7. **The `smalltalk` Mongo DB's old seed collections** (apps, chats, people, subjects…) are not touched by this plan.

## Global Constraints

- Both repos: `type` never `interface`; full-word names; no `let`/`for`/`while`; braced `if`; explicit access modifiers.
- Client: no `.spec.ts` files; `input()`/`output()`; HTTP only in `core/services/<topic>.service.ts` with `HttpClient`
  in the constructor; no `location.hash` writes outside the `AppStore` effect.
- Server: watson models are only ever `find`-ed; every watson query starts from `allowedAppsFilter(user)`; a room the
  user may not see is a 404; nothing is cached.
- CSS class names and `window.STState` keys used by the legacy engines do not change.
- Other sessions edit these repos. Before each task: `git status` in both repos, and don't start the search tasks (9, 10)
  while the "Search store date range refactor" session is still changing `search.store.ts`.
- Ask the user before every commit (memory rule). The "Commit" steps mean: show the diff summary, ask, then commit.

## Review Focus

1. A deep link (`#c=<chatId>&m=<messageId>`) to a message that is not in the newest page: the chat must open on that
   message. Owned by Task 4 (`around=`) and Task 8.
2. A chat in an app the user may not see, reached by a pasted link: 404 from the server, and the client clears `c`
   instead of showing an empty conversation. Owned by Task 3 and Task 8.
3. Switching the selected user while a chat is open: the "out" side must flip without a stale page. Owned by Task 8.
4. A sender who is not in `users` (only `from.display_name` on the message): the name must still show. Owned by Task 2.
5. The keyboard engine on the open chat (`curMsg` reads `STData.chats[...].days`): arrow keys and shortcuts on messages
   must keep working. Owned by Task 11.

---

## Phase A — server endpoints (repo `smalltalk-server`)

Verification for every server task: `npm run build && npm run lint`, then start the server (`npm start`) and run the
task's curl checks against `http://localhost:3000/api/v1` (no token needed outside production; the dev user sees every
app). `jq -e` exits non-zero when an assertion fails.

### Task 1: Move the display code to shared; `GET /applications`

**Files:**
- Move: `src/modules/corpus/utils/display-labels.util.ts` → `src/shared/utils/display-labels.util.ts`
- Move: `src/modules/corpus/utils/corpus-chats.util.ts` → `src/shared/utils/chat-shape.util.ts`
- Move: display types (`AppSource`, `Person`, `ChatSummary`, `ChatDay`, `ClientMessage`, `ClientAttachment`, `GalleryItem`) from
  `corpus.types.ts` → `src/shared/types/client-shapes.types.ts`; display consts → `src/shared/consts/display.consts.ts`
- Create: `src/modules/application/{application.module,application.controller,application.service}.ts`
- Modify: `src/modules/corpus/*` imports (the bridge keeps working until Task 12), `src/app.module.ts`

**Interfaces:**
- Produces: `GET /applications` → `AppSource[]`, real applications only, allowed only, `chats` = visible chatroom count,
  in `applications` order. No `all` / `none` entries (they become client constants in Task 6).
- Produces: `ChatSummary = Omit<CorpusChat, 'days' | 'gallery' | 'lastSenderId'> & { lastSenderId: string | null }`.

- [ ] **Step 1:** Move the files and types; the corpus module imports from the new paths. `npm run build` passes and
  `curl -s localhost:3000/api/v1/bootstrap | jq -e '.chats | length == 126'`.
- [ ] **Step 2:** Add the application module.
- [ ] **Step 3: Check**
  `curl -s localhost:3000/api/v1/applications | jq -e 'length == 8 and all(.[]; .id and .name and (.chats|type)=="number") and (map(.id) | index("all")) == null'`
- [ ] **Step 4: Commit** `feat(application): GET /applications; move display shapes to shared`

### Task 2: `GET /users` (the users column) and `POST /people/bulk`

**Files:** Create `src/modules/user/{user.module,user.controller,user.service}.ts`, `src/modules/user/utils/user-entry.util.ts`
(moved `buildUserEntry`, `buildPeople`, `toPerson` from `corpus-assemble.util.ts`).

**Interfaces:**
- Produces: `GET /users?appIds=a,b&from=YYYY-MM-DD&to=YYYY-MM-DD` → `Subject[]` (the bootstrap's `subjects` entries),
  only users with at least one visible chat that has a message in the range, newest activity first. `appIds` absent = all allowed.
- Produces: `POST /people/bulk` body `{ ids: string[] }` → `Record<string, Person>`. An id missing from `users` falls back
  to the newest visible message from that id (`from.display_name`, `from.original_id`, phone `''`). Ids the user may not see are left out.

- [ ] **Step 1:** Implement both.
- [ ] **Step 2: Check** (the second id is a sender with no `users` document; find one with
  `mongosh watson --eval 'db.messages.distinct("from.user_id").filter(id => !db.users.findOne({_id:id}))'`, or skip if none)
  - `curl -s 'localhost:3000/api/v1/users' | jq -e 'length > 0 and all(.[]; .chatIds and .nChats >= 1 and .subject == true)'`
  - `curl -s -XPOST localhost:3000/api/v1/people/bulk -H 'content-type: application/json' -d '{"ids":["<user id>","<sender-only id>"]}' | jq -e 'length == 2 and all(.[]; .name != "")'`
- [ ] **Step 3: Commit** `feat(user): GET /users and POST /people/bulk`

### Task 3: `GET /chatrooms`, `GET /chatrooms/:id`, `GET /chatrooms/:id/gallery`

**Files:** Create `src/modules/chatroom/{chatroom.module,chatroom.controller,chatroom.service}.ts`.

**Interfaces:**
- Produces: `GET /chatrooms?userId=&appIds=&from=&to=` → `{ chats: ChatSummary[]; people: Record<string, Person> }`.
  `userId` = only rooms with that member; `from`/`to` = only rooms with a message in range (replaces client `chatInRange`);
  newest first. `people` = participants and last senders.
- Produces: `GET /chatrooms/:id` → `{ chat: ChatSummary; people }`; 404 when missing or not allowed.
- Produces: `GET /chatrooms/:id/gallery` → `GalleryItem[]`; 404 like above.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Check**
  - `curl -s 'localhost:3000/api/v1/chatrooms' | jq -e '.chats | length == 126 and all(.[]; has("days") | not)'`
  - `curl -s "localhost:3000/api/v1/chatrooms?userId=<user id>" | jq -e 'all(.chats[]; .participants | index("<user id>"))'`
  - `curl -s -o /dev/null -w '%{http_code}' localhost:3000/api/v1/chatrooms/000000000000000000000000` prints `404`
  - With a token whose `allowedApps` excludes a room's app (claims in `src/shared/auth/consts/auth.consts.ts`): that room is `404`.
- [ ] **Step 3: Commit** `feat(chatroom): chat room list, single room and gallery`

### Task 4: `GET /chatrooms/:id/messages`

**Files:** Create `src/modules/message/message.controller.ts`, `src/modules/message/message.service.ts`; modify `message.module.ts`.

**Interfaces:**
- Produces: `GET /chatrooms/:id/messages?ownerId=&before=<messageId>|after=<messageId>|around=<messageId>&limit=50`
  → `{ days: ChatDay[]; people: Record<string, Person>; hasOlder: boolean; hasNewer: boolean }`.
  No cursor = newest page. `around` = `limit/2` each side of the message, the message included. Days oldest first.
  `dir` is `'out'` exactly when `sender === ownerId`. `limit` capped at 200. 404 like Task 3.

- [ ] **Step 1:** Implement (sort on `sent_datetime`, then `_id`, as `compareMessages` does).
- [ ] **Step 2: Check**
  - newest page: `jq -e '(.days | map(.msgs | length) | add) <= 50 and .hasNewer == false'`
  - `around=<an old message id>`: `jq -e '[.days[].msgs[].id] | index("<id>") != null'`
  - `ownerId=<member>`: `jq -e 'all(.days[].msgs[]; (.dir == "out") == (.sender == "<member>"))'`
  - paging: the oldest id of page 1 as `before` gives a page whose ids don't overlap page 1.
- [ ] **Step 3: Commit** `feat(message): paged chat messages`

### Task 5: Search returns records

**Files:** Modify `src/modules/search/{search.service,types/search.types}.ts`.

**Interfaces:**
- Produces: `SearchHit = { id; chatId; sentAt; day: { date: string; iso: string }; message: ClientMessage }` and
  `SearchResult = { items: SearchHit[]; total; chats: Record<string, ChatSummary>; people: Record<string, Person> }`.
  Existing fields keep their meaning, so the current client keeps working until Task 9.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Check** `curl -s -XPOST localhost:3000/api/v1/search -H 'content-type: application/json' -d '{"type":"generalSearch","text":"<a word in the data>","dateRange":{"from":null,"to":null}}' | jq -e '. as $result | .total > 0 and all(.items[]; .message.id == .id and $result.chats[.chatId] != null)'`
- [ ] **Step 3: Update the endpoint table** in the server `CLAUDE.md` with Tasks 1–5.
- [ ] **Step 4: Commit** `feat(search): return message records with their chats and people`

---

## Phase B — client stores (repo `smalltalk-client`)

Verification for every client task: `npm run build && npm run lint` pass, then `npm start` (server running) and the
task's browser check (Chrome DevTools MCP: navigate, snapshot, no errors in `list_console_messages`).
Until Task 12 the bootstrap still loads, so each task can switch its readers over without breaking the rest.

### Task 6: Services, stores, and the non-corpus helpers out of `corpus.db.ts`

**Files:**
- Create: `core/services/{application,user,chatroom,message}.service.ts` (one method per endpoint of Tasks 1–4)
- Create: `core/state/apps.store.ts`, `core/state/people.store.ts`, `core/state/users.store.ts`, `core/state/chats.store.ts`, `core/state/messages.store.ts`
- Create: `core/consts/apps.consts.ts` (`APP_ALL`, `APP_NONE`, moved from the server consts)
- Move out of `core/data/corpus.db.ts`: `appList`/`appHas`/`appMulti` → `core/domain/app-scope.util.ts`;
  `TIME_ZONE`/`timeZoneState`/`timeZoneLabel` → `core/domain/time-zone.util.ts` (reads `TIME_ZONES`, not `corpus.zones`);
  `describe` → `core/domain/message-description.util.ts`; `readLocalStorage`/`writeLocalStorage` → `core/domain/local-storage.util.ts`.
  Update every import of these.
- Move: the display types out of `core/types/corpus.types.ts` → `core/types/chat.types.ts` (same names). Update imports.

**Interfaces (produced, used by every later task):**
- `AppsStore`: `$apps(): AppSource[]` (with `APP_ALL` first), `appById(id: string): AppSource | undefined` (keeps the
  multi-app `"a,b"` resolution of today's proxy), `appKey(appIds: string[]): string`, `load(): Promise<void>`.
- `PeopleStore`: `$people(): Record<string, Person>`, `person(id: string): Person | undefined`,
  `upsert(people: Record<string, Person>): void`, `ensure(ids: string[]): Promise<void>` (bulk-loads missing ids).
- `UsersStore`: `$users(): Subject[]`, `userById(id: string): Subject | undefined`, `load(appId: string, range: DateRange): Promise<void>`.
- `ChatsStore`: `$chats(): ChatSummary[]` (current list), `chatById(id: string): ChatSummary | undefined` (any chat seen),
  `loadList(query: { userId?: string; appId: string; range: DateRange }): Promise<void>`,
  `loadOne(id: string): Promise<ChatSummary | null>` (null on 404).
- `MessagesStore`: `$days(chatId: string): ChatDay[]`, `$hasOlder(chatId)`, `$hasNewer(chatId)`,
  `open(chatId: string, ownerId: string | null, aroundMessageId?: string): Promise<void>` (drops that chat's pages when
  `ownerId` changed), `loadOlder(chatId)`, `loadNewer(chatId)`, `find(chatId, messageId): { day: ChatDay; message: Message } | null`.
- Every store calls `PeopleStore.upsert` with the `people` of each response.
- `ChatSummary` (client) = `Omit<Chat, 'days' | 'gallery'>`; `Chat` stays for the open chat (`ChatSummary & { days }`).

- [ ] **Step 1:** Move the helpers and types; `npm run build` passes with no behaviour change.
- [ ] **Step 2:** Add services and stores. `AppStore.init()` calls `AppsStore.load()` before reading the hash.
- [ ] **Step 3: Check** the app loads as before; Network shows `GET /api/v1/applications`.
- [ ] **Step 4: Commit** `refactor: per-resource services and stores; helpers out of corpus.db`

### Task 7: Apps, people and users columns read the stores

**Files:** every reader of `corpus.apps` / `corpus.appById` / `corpus.people` / `corpus.subjects` / `corpus.subjectById` /
`corpus.translators` / `corpus.zones`: `app-picker`, `app-stack`, `default-app-select`, `search-card`, `profile-page`,
`top-bar`, `link-panel`, `subject-list`, `person-name`, `nickname.util.ts`, `message.component`, `details-pane`,
`file-viewer`, `preview-info`, `preview-audio-stage`, `condition-row2`, `global-search-panel`, `smart-summary.util.ts`,
`query.engine.ts` (`personByToken`, `expressionTokens`, `fieldValues`, `fieldHaystack`: take a
`people: Record<string, Person>` / `chats: ChatSummary[]` argument), `facets.util.ts` (`FACETS` labellers take the lookups
as arguments; `corpusToday()` → `todayIso()` from `new Date()` in UTC+3), `app.store.ts`.

`subject-list` loads `UsersStore.load(appId, range)` when app or range changes (replaces its client-side range filter).
`translators` has no source: an empty `TRANSLATORS` const in `core/consts/` until the translation service exists.

- [ ] **Step 1:** Switch the readers. `grep -rn "corpus\.\(apps\|appById\|people\|subjects\|subjectById\|translators\|zones\)" src/app` prints nothing.
- [ ] **Step 2: Check:** app picker lists 8 apps with counts; users column fills per app and per range; nicknames still apply; profile time-zone list shows 5 zones.
- [ ] **Step 3: Commit** `refactor: apps, people and users from their stores`

### Task 8: Chat list and conversation read the stores

**Files:** `chat-list`, `chat-row`, `conversation`, `message.component`, `deep-link`, `details-pane` (gallery from
`GET .../gallery`), `file-viewer`, `queue-board`, `queue-panel`, `complex-search.component` (`$scopeChats` from
`ChatsStore.loadList({ appId })`), `app.store.ts` (`$chats`, `$activeChat`, `init()` hash checks, `OPEN_CHAT` /
`SELECT_SUBJECT` / notification actions), `queues.model.ts` (`itemsOf` returns `[]`, Decision 6), `smart-summary.util.ts`
(reads the open chat's `MessagesStore.$days`).

- `AppStore.init()`: hash `c` → `ChatsStore.loadOne`; on `null` clear `c` and `m` (Review Focus 2). Hash `u` → `UsersStore.userById`.
- Opening a chat → `MessagesStore.open(chatId, subjectId, hashMessageId)`; scrolling to the top/bottom of the conversation
  → `loadOlder` / `loadNewer`. Changing the selected user re-opens the open chat with the new `ownerId` (Review Focus 3).
- Delete `assignOwner`, `ownerOf`, `chatInRange`, `isChatMember` from `corpus.db.ts`; `OPEN_CHAT` gets the owner from the current `subjectId`.

- [ ] **Step 1:** Switch the readers. `grep -rn "corpus\.\(chats\|chatById\)\|chatInRange\|assignOwner\|ownerOf" src/app` prints only `corpus.db.ts`, `search.util.ts`, `legacy-bridge.service.ts`.
- [ ] **Step 2: Check:** pick a user → their chats; open a chat → newest messages, scroll up loads older; switch user →
  sides flip; paste `#c=<id>&m=<old message id>` → opens on that message; paste `#c=000000000000000000000000` → no chat open, `c` gone from the URL.
- [ ] **Step 3: Commit** `refactor: chat list and conversation load from the server`

### Task 9: Search results without the corpus

**Files:** `core/types/search.types.ts` (new `SearchHit` / `SearchPage` from Task 5), `core/domain/search.util.ts`
(`toMatchRecords(hits)` builds `{ chat: ChatsStore.chatById(hit.chatId), day: hit.day, message: hit.message, before: null, after: null }`;
delete `_placeIndex`, `hasGeneratedText`, `generatedTextMatches`, `mergeMatchRecords`), `core/state/search.store.ts`
(upsert `chats`/`people` from each page; drop the generated-match merge), `chat-list` / `complex-search-result-list`.

- [ ] **Step 1:** Implement. `before`/`after` context lines come back empty: check every template that reads them guards on null.
- [ ] **Step 2: Check:** all four searches return and render results, including hits in chats never opened; paging "more" works; clicking a result opens the chat on that message.
- [ ] **Step 3: Commit** `refactor(search): render server records`

### Task 10: Drop the generated searchable text

**Files:** `core/domain/file-content.util.ts` (delete `enrichCorpus`, `attachTranscript`, `attachContent` and their
callers; keep the `preview*` generators the viewer calls per attachment), `core/services/corpus.service.ts` (stop calling `enrichCorpus`),
readers of `voiceTranscriptText` / `fileContent` / `stickerText` (`message-extras`, `audio-attachment`, `findMatchText`).

- [ ] **Step 1:** Implement. `grep -rn "voiceTranscriptText\|enrichCorpus\|attachContent" src/app` prints nothing.
- [ ] **Step 2: Check:** voice messages and files render; the file viewer still shows its preview pages.
- [ ] **Step 3: Commit** `refactor: drop browser-generated transcripts and file text`

### Task 11: Legacy engines through an adapter

**Files:** `core/services/legacy-bridge.service.ts`.

`window.STData` becomes an object with getters: `chats` = `ChatsStore.$chats()` with the open chat replaced by
`{ ...summary, days: MessagesStore.$days(openId) }`; `people` = `PeopleStore.$people()`; `subjects` = `UsersStore.$users()`.
The tour's `inR(chat)` reads `chat.days`: summaries get `days: []`, so add `isInRange: true` to list entries (the list is already range-filtered) and
change nothing in the engines; if `inR` then fails, the tour step is the one place allowed to change (note it in the commit).

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Check:** in an open chat, arrow keys move between messages and the message shortcuts act on the right one (Review Focus 5); run the tour start to end.
- [ ] **Step 3: Commit** `refactor(legacy-bridge): STData from the stores`

---

## Phase C — delete the bridge (both repos)

### Task 12: Delete the corpus

**Files:**
- Client delete: `core/data/corpus.db.ts`, `core/services/corpus.service.ts`, `CorpusDto`/`Db` from `core/types/chat.types.ts`,
  the `provideAppInitializer(CorpusService)` line in `app.config.ts` (replaced by `AppStore.init()` from Task 6).
- Server delete: `src/modules/corpus/` and its line in `app.module.ts`.
- Docs: client `CLAUDE.md` (search-store paragraph: hits are records; mention the stores), server `CLAUDE.md` (drop the
  bootstrap row and the "bridge is temporary" paragraph; add Tasks 1–4 endpoints if Task 5 Step 3 missed any).

- [ ] **Step 1:** Delete. `grep -rni "corpus" src/` in both repos prints nothing (rename any leftover comment).
- [ ] **Step 2:** `npm run build && npm run lint` in both repos.
- [ ] **Step 3: Check:** fresh load with DevTools Network: no `/bootstrap`; first load only requests `applications`,
  `users`, and `chatrooms` / `messages` when the URL has `c`. Repeat the Task 7–11 checks quickly.
- [ ] **Step 4: Commit** (each repo) `refactor: remove the corpus`


---

## Amendments (2026-12-16, executed by the "Search store date range refactor" session)

Decided by the user after this plan was written. They override the tasks above where they disagree.

**A1 · Generated text stays searchable** ("if it has the word it should appear"). Task 10 is cancelled. Once the corpus is
gone the browser no longer holds every message, so the server must produce the same voice-transcript / file / sticker
text (port the deterministic `preview*` generators to `src/shared/utils/`) and `POST /search` matches it next to
`content`. Task 9 keeps the client merge only until that lands, then deletes `generatedTextMatches`. Revisit after the
user checks (2026-12-17) whether real transcripts exist.
**Answered 2026-12-17: no real transcripts today.** Voice transcripts are hidden behind `isVoiceTranscriptEnabled = false`
(`core/consts/file-content.consts.ts`); the generators stay. File and sticker text still follow A1.

**A2 · Permissions: `GET /me` and `PermissionsStore`** (new Task 13, server + client).
- Server `src/modules/me/`: `GET /me` → `{ email: string; allowedApps: string[] }` from `@CurrentUser()`.
- Client `core/services/me.service.ts`, `core/state/permissions.store.ts`: `$email()`, `$allowedApps()`,
  `canSeeApp(appId): boolean`; loaded in `AppStore.init()` before the hash is read. The app picker lists only allowed
  apps; a pasted link to an app the user may not see falls back to the default app.

**A3 · Saved searches, alerts and queues on the server** (new Tasks 14–15). They belong to `smalltalk-alerts`, which does
not exist yet; until it does they live in our own `smalltalk` DB (`TAVOR_CONNECTION`), one owner per document
(`ownerEmail` from the JWT). Saved searches come along because alerts and queues point at them (`searchId`).
- Collections (explicit names; the DB still holds old mock collections, none of these names): `saved_searches`,
  `alerts`, `queues`, `queue_seen`.
- Server modules `saved-search`, `alert`, `queue`: `GET` (the user's, plus shared saved searches), `POST`,
  `PATCH /:id`, `DELETE /:id` (owner only; someone else's id is 404); queues also `GET /queue/seen`,
  `POST /queue/seen` `{ itemIds, at }`, `DELETE /queue/seen/:itemId` (routes are singular, like the rest of the server: `saved-search`, `alert`, `queue`). Deleting a saved search deletes its alerts and queues.
- Local data: the client's seed searches / alerts / queues are inserted once into the local `smalltalk` DB with the
  prototype app keys resolved to real ids (a one-off `mongosh` script, not committed — same as the other mock data).
- Client: `core/services/{saved-search,alert,queue}.service.ts`; `SavedSearchesStore`, `AlertsStore`, `QueuesStore`
  (`@ngrx/signals` + `withEntities`, `callState`). `savedSearches`, `alerts`, `queues` and `queueSeen` leave `AppState`;
  the `*_SEARCH` / `*_ALERT` / `*_QUEUE` actions call the stores (optimistic update, rolled back with a toast on error).
  `LegacyBridge` keeps the old `STState` keys for the engines. `SEED_*` consts and `resolvePrototypeAppKey` are deleted.

**Order:** A2 and A3 do not depend on the corpus work and go first (Tasks 13–15), then Tasks 1–9, 11, 12.

**A4 · Keep from the "Corpus module purpose" session's work.**
- `Person.original_id` (the source-platform id, shown next to the name in the users column) is carried into the shared
  `Person` type and every response that sideloads people (Tasks 1, 2), and into the client's `Person`.
- Task 8 also deletes the synthetic history (`history.util.ts` `buildHistory` / `makeOlderDay`, the conversation's
  `$historyPool` / `$olderDays`): older messages come only from `MessagesStore.loadOlder`.
- Membership stays "a chat belongs to every member" (`participants`); Task 8's `dir` from `ownerId` replaces
  `assignOwner` with the same result.
