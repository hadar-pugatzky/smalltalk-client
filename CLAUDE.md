# CLAUDE.md — Smalltalk client

Angular 19 client for Smalltalk (`smalltalk-client`). Its API is the sibling repo `../smalltalk-server` (NestJS + local MongoDB, GitHub `hadar-pugatzky/smalltalk-server`); both are grouped in the GitHub Project "smalltalk". `ng serve` proxies `/api` to the server on http://localhost:3000 (`proxy.conf.json`). There is no mock server left.

Conventions follow the team standard from the Buster repo (`dev` branch, `app/client/CLAUDE.md`).

## Tech Stack
- Angular 19, standalone components, signals
- ng-zorro-antd for UI widgets
- SCSS for styling

## Commands
```bash
npm start        # Dev server (http://localhost:4200); start MongoDB + ../smalltalk-server first
npm run build    # Production build
npm run watch    # Incremental dev build (watch mode)
npm run format   # Prettier over src/
npm run lint     # ESLint (convention rules)
```

## Folder Structure
```
src/app/
├── core/           # Singleton services, state, api, domain logic, app-wide utilities
│   ├── services/       # App-wide services (engines/ = legacy keyboard + tour layer)
│   ├── routes/         # View components for pages
│   ├── types/          # Core types, grouped by topic (<topic>.types.ts)
│   └── consts/         # Core constants
├── features/       # Each feature owns its own atomic design layers
│   └── <feature>/
│       ├── atoms/          # Feature-specific basic UI elements
│       ├── molecules/      # Feature-specific combinations of atoms
│       ├── organisms/      # Business logic components
│       ├── types/          # Feature-specific types, grouped by topic
│       ├── consts/         # Feature-specific constants
│       └── mapping/        # Feature-specific translation maps (*.label-map.ts)
├── shared/         # Only truly cross-feature items (used by 2+ features)
│   ├── atoms/  molecules/  types/  consts/  mapping/  pipes/
```

Path aliases: `@core/*`, `@features/*`, `@shared/*`.

## Atomic Design (Component Architecture)
- **Atoms** — Basic UI elements (buttons, inputs, icons); no logic, purely presentational
- **Molecules** — Combinations of atoms; minimal logic if needed
- **Organisms** — Live in `features/` only; contain most of the business logic

## Conventions
- Use standalone components
- **Signals for inputs/outputs**: use `input()` and `output()` for component communication
- **Direct imports**: always import from the specific file path — no `index.ts` barrels
- No spec/test files (`.spec.ts`)
- Prettier: `semi: true`, `arrowParens: always`, `useTabs: false`, `bracketSpacing: true`, `printWidth: 120`, `singleQuote: true`, `trailingComma: "all"`, `tabWidth: 2`, `singleAttributePerLine: true`
- Types live in the owning area's `types/` folder (or `shared/types/` if used by 2+ features). Related types share one `<topic>.types.ts` file (e.g. `chat.types.ts`); don't make one file per type
- Use `type`, never `interface`
- **Every component has 3 separate files**: `.ts`, `.html`, `.scss` (even if empty)
- **No inline templates/styles**: always use `templateUrl` and `styleUrl`

## SCSS Rules
- **Mirror HTML hierarchy**: SCSS nesting matches the HTML structure
- **No global styles**: component styles only. Exceptions: CSS variables (`styles/base/_tokens.scss`), fonts, the ng-zorro bridge, scrollbar appearance
- **App-wide rules**: rules no single component owns (keyboard/tour engine classes, page-level states, selectors that cross component boundaries, keyframes, and rules whose cascade order spans components) live in `app.component.scss`, which uses `ViewEncapsulation.None`. Before scoping one of them into a component, check it still wins the cascade: scoped selectors gain specificity and load after the app sheet
- **No `!important`**: use `ViewEncapsulation.None` at component level for ng-zorro overrides

## Naming Conventions
- **Full-word names**: no single letters or abbreviations (e.g. `msg` → `message`, `(m) => m.id` → `(message) => message.id`, `c` → `chat`). This covers lambda parameters too
- Private members: `_` prefix
- Signals: `$` prefix (e.g., `$count`); private signals: `_$` prefix
- Booleans: `is` prefix
- Constants: UPPER_SNAKE_CASE in `consts/` folders
- File names: lowercase kebab-case, `name.kind.ts` (e.g. `tour.service.ts`, `queues.util.ts`)
- Selectors: `app-` prefix for components (`app-chat-row`, attribute ones `svg[app-icon]`) and `app` for directives (`[appOutside]`)
- CSS classes: lowercase kebab-case, no IDs
- Translation files: `*.label-map.ts` in `mapping/` folders

## Code Style
- **Explicit access modifiers**: every class member has `public`, `private`, or `protected`
- No `let`, `for`, `while` — use `forEach`, `map`, `filter`, `reduce`, etc.
- **Always brace `if` statements**
- Clickable elements use `<button>` (not divs/spans); navigation links use `<a>`
- SOLID: single responsibility, dependency inversion, DRY

## Search store
`core/state/search.store.ts` (`@ngrx/signals` `signalStore`) holds the four searches, one slice each in `searchMapper: Record<SearchType, SearchSlice>`; a slice is `EntityState<SearchHit> & { query, callState, total, matchedChats, chatsLoaded }`:
- `complexSearch`: the complex-search window; `generalSearch`: the top bar (they share the results list; running one clears the other)
- `combinedSearchQuery`: the search under the "צ׳אטים" title, inside the picked contact's chats (needs a contact)
- `chatSearch`: find in the open chat

`dateRange` is shared and sent with every search; `SET_RANGE` re-runs the active ones. Requests go through `core/services/search.service.ts`: complex and general search send one `/complex-search/big-search` per app (which chats match, and how many messages), then each page loads the matching messages of the next 20 chats (`small-search`, and `/message` filtered with `evaluateNode`); find in chat is `/chatroom/search`, the contact's chats `/chatroom/combined-search`. `core/domain/complex-request.util.ts` builds the request; the server cannot search files, dates or language, so those conditions are dropped (`SEARCHABLE_FIELDS`) and a query with nothing else finds nothing. Hits are message ids; `core/domain/search.util.ts` turns them into the `MatchRecord`s the views render (`AppStore.$complexSearchRun`). Typed searches are debounced; `AppStore` clears a typed search when its contact / chat is no longer selected. `LegacyBridge` still exposes `complexSearchRun`, `listSearch` and `chatSearch` on `window.STState` for the engines.

**The URL is the shareable view.** One effect in `AppStore` rebuilds the hash from state on every change; `init()` reads every part back (`readHashParams`, `core/domain/url-state.util.ts`). Keys: `q` (complex query) or `gs` (general text), `rf` (results filters + modes), `sort`, `cw` (complex window open), `from` / `to` / `preset` (date range, when not the default), `page`, `av` / `ar` / `af` / `as` (alerts page: view, rule, folder, sort), `app`, `u`, `us`, `ls`, `c`, `m`, `cs`. New view state that should survive a pasted link goes in both places; don't write `location.hash` anywhere else.

## Server-backed stores
Root `@ngrx/signals` stores in `core/state/`, loaded at boot (`BootService.boot`) or when a view needs them:
- The server sends documents as stored (`core/types/api.types.ts`); `core/domain/api-shape.util.ts`, `subjects.util.ts` and `day-label.util.ts` turn them into the shapes the views render (`chat.types.ts`). `ChatsStore` reads `GET /chatroom` and filters by app scope in the browser (the API has no app parameter); previews follow from `GET /message/last-message`. `UsersStore` builds the users column from the same rooms. `MessagesStore` pages with `/message` and `/message/neighbors`. `PeopleStore.ensure` loads names from `POST /user/ids`. `ScopeChatsStore` holds every chat in the app scope and date range, `SenderMessagesStore` one sender's messages, `SearchPreviewStore` the live results while typing. There is no startup corpus.
- `LiveUpdatesService` shows new messages without a reload. The API has no push, so it polls while the tab is visible: the open chat's newest page every 3 seconds (`MessagesStore.refresh`: new, edited and deleted messages), and the chats active lately every 5 seconds (`applyActive` on `ChatsStore`, `UsersStore` and `ScopeChatsStore`). Intervals are in `live-updates.consts.ts`.
- `PermissionsStore`: the user from `GET /auth/me`; the allowed apps are the ones `GET /application` returned (`canSeeApp`, `canUseAppScope`). A pasted link or saved default app the user may not see falls back to the default; the app picker lists only allowed apps. One app is chosen at a time (`canUseAppScope`): an old link or default with `all` or several ids falls back too. The general search does not run while no app is chosen.
- `SavedSearchesStore` (`mine()`, `team()`, `queues()`): a server list built on `withRemoteCollection` (`remote-collection.feature.ts`). Changes show at once with a temporary id and roll back with a toast when the server refuses. They are not in `AppState`; the `*_SEARCH` / `*_QUEUE` actions call them, and `LegacyBridge` still puts `savedSearches` (the user's own), `queues` and `queueLoads` on `window.STState`.
- A saved search is the API's `/queues` document: a name, a `ComplexCondition`, **one** application and its `admins` (the user's own = the user is an admin). `saved-searches.model.ts` turns it into the tree the builder edits and back (`fromComplexCondition` / `toComplexCondition`); saving under several apps creates one per app. The API has no field for favorites or for what is on the queue board, so both are in localStorage (`st.pinnedSearches`, `st.queues`; the newest three of the user's own until they pick). There are no seen marks, colors or word lists. `QueueItemsStore` loads the messages of the searches on the board.

- `AlertsStore`: the user's alerts (`/alert`), messages that matched their alert rules. All of them are loaded (the newest 30 with every poll, the older ones 500 at a time), because the list groups them in folders by rule name with counts, and the API can neither count nor search them. Messages are looked up only for the rows on screen (`findMatches`), and for all the alerts while the list is searched, or sorted by sender, app or chat. The alert service (Watson → Rabbit → rules) writes them; the client only reads them and marks them seen or not seen (`isReaden: false` in `markReaden` is not in the API reference). An alert holds the rule's name and the chat, not the message: the store takes the newest message up to the alert's time that the rule's conditions match (`SearchService.newestMatch`). When the rule was renamed or deleted there is no message, and the alert opens the chat. `LiveUpdatesService` polls the unseen count, and the list while the `alerts` page is open.
- `AlertRulesStore`: the rules (`/alert-rule`), managed in the `alerts` page (`alertsView`: `inbox`, `rules`, `form`; `av` / `ar` in the hash). The creator and the editors change a rule, its conditions included, and turn it on or off (`setActive`); only the creator deletes it; someone it only alerts sees it as read-only text (a "view only" badge and notice, no fields). The server goes beyond the API reference here (`is_active`, set with `isActive` in `edit`; `query` in `edit`; editors). Nothing sets iJump or Splunk, so those switches are off limits in the form.

## Legacy layer
`core/services/engines/keyboard.engine.ts` and `tour.engine.ts` are ported verbatim from the prototype (`// @ts-nocheck`). They drive the DOM by CSS class and talk to the app through `window.STState` / `STDispatch` / `STData` (set up by `LegacyBridge`). Renaming CSS classes or `AppState` keys breaks them silently.

## Deferred
- Hebrew UI strings → `*.label-map.ts` files, and removing magic numbers: planned for a later round.
- Component SCSS is still flat (moved rule by rule); nesting to mirror the HTML is a later pass.
- Renaming existing short variable names to full words (see Naming Conventions): new code follows the rule now; existing code gets renamed in a later pass.
