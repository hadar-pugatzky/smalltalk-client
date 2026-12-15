# CLAUDE.md — Smalltalk client

Angular 19 client for Smalltalk. The real server runs in a closed network; this repo is only the client. `src/mock-server/` simulates the backend in-process (an HTTP interceptor) so the client runs standalone.

Conventions follow the team standard from the Buster repo (`dev` branch, `app/client/CLAUDE.md`).

## Tech Stack
- Angular 19, standalone components, signals
- ng-zorro-antd for UI widgets
- SCSS for styling

## Commands
```bash
npm start        # Dev server (http://localhost:4200)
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
src/mock-server/    # In-process mock backend (types/ and consts/ the same way)
```

Path aliases: `@core/*`, `@features/*`, `@shared/*`, `@mock/*`.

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
- Types live in the owning area's `types/` folder (or `shared/types/` if used by 2+ features). Related types share one `<topic>.types.ts` file (e.g. `corpus.types.ts`); don't make one file per type
- Use `type`, never `interface`
- **Every component has 3 separate files**: `.ts`, `.html`, `.scss` (even if empty)
- **No inline templates/styles**: always use `templateUrl` and `styleUrl`

## SCSS Rules
- **Mirror HTML hierarchy**: SCSS nesting matches the HTML structure
- **No global styles**: component styles only. Exceptions: CSS variables (`styles/base/_tokens.scss`), fonts, the ng-zorro bridge, scrollbar appearance
- **App-wide rules**: rules no single component owns (keyboard/tour engine classes, page-level states, selectors that cross component boundaries, keyframes, and rules whose cascade order spans components) live in `app.component.scss`, which uses `ViewEncapsulation.None`. Before scoping one of them into a component, check it still wins the cascade: scoped selectors gain specificity and load after the app sheet
- **No `!important`**: use `ViewEncapsulation.None` at component level for ng-zorro overrides

## Naming Conventions
- Private members: `_` prefix
- Signals: `$` prefix (e.g., `$count`); private signals: `_$` prefix
- Booleans: `is` prefix
- Constants: UPPER_SNAKE_CASE in `consts/` folders
- File names: lowercase kebab-case, `name.kind.ts` (e.g. `tour.service.ts`, `queues.util.ts`)
- CSS classes: lowercase kebab-case, no IDs
- Translation files: `*.label-map.ts` in `mapping/` folders

## Code Style
- **Explicit access modifiers**: every class member has `public`, `private`, or `protected`
- No `let`, `for`, `while` — use `forEach`, `map`, `filter`, `reduce`, etc.
- **Always brace `if` statements**
- Clickable elements use `<button>` (not divs/spans); navigation links use `<a>`
- SOLID: single responsibility, dependency inversion, DRY

## Legacy layer
`core/services/engines/keyboard.engine.ts` and `tour.engine.ts` are ported verbatim from the prototype (`// @ts-nocheck`). They drive the DOM by CSS class and talk to the app through `window.STState` / `STDispatch` / `STData` (set up by `LegacyBridge`). Renaming CSS classes or `AppState` keys breaks them silently.

## Deferred
- Hebrew UI strings → `*.label-map.ts` files, and removing magic numbers: planned for a later round.
- Component SCSS is still flat (moved rule by rule); nesting to mirror the HTML is a later pass.
- Component selectors: rename the `st-*` prefix to `app-*` (e.g. `st-chat-row` → `app-chat-row`; `app-root` and `app-complex-search` already use it). Directive selectors (`[stOutside]`, `[stPortal]`, `[stStopClick]`, `[st-avatar]`, `svg[st-tick]`) follow the same change (`[appOutside]` …). Before renaming, grep SCSS and the legacy engines for element selectors (`st-…`), because they break silently.
- Variable names: use full words, not single letters or abbreviations (e.g. `(m) => m.id` → `(message) => message.id`, `c` → `chat`). This covers lambda parameters too.
