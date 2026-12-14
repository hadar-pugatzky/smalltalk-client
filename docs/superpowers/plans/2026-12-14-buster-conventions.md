# Buster Conventions Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the Smalltalk Angular client in line with the Buster client conventions without changing what the app does or how it looks.

**Architecture:** This is a pure refactor on branch `feat-client-v1`. Each task applies one rule across the whole of `src/`, leaves the build green and gets one commit. Mechanical rules (moves, renames, splits, lint fixes) are done with TypeScript-compiler or ESLint-driven scripts, not by hand. The structural tasks come first, then the styling tasks, then the code-style rules, and ESLint enforcement comes last.

**Tech Stack:** Angular 19 (standalone components, signals), ng-zorro, SCSS, TypeScript 5, Prettier, ESLint with angular-eslint.

**Spec:** Buster repo `https://github.com/OriG1503/Buster`, branch `dev`: `CLAUDE.md` ("Cross-project Conventions") and `app/client/CLAUDE.md` ("Folder Structure", "Conventions", "SCSS Rules", "Naming Conventions", "Code Style"). The user's decisions are listed below.

## Global Constraints

- Work only on `feat-client-v1`. One commit per task. `npx ng build` must end with `Application bundle generation complete` and print no `ERROR` after every task.
- No behaviour or visual change. The app must look and act the same after every task.
- Prettier config, copied verbatim: `semi: true`, `singleQuote: true`, `tabWidth: 2`, `useTabs: false`, `bracketSpacing: true`, `printWidth: 120`, `trailingComma: "all"`, `arrowParens: "always"`, `singleAttributePerLine: true`.
- Use `type`, never `interface` (already done in commit 24080fe).
- Types go in the owning area's `types/` folder (`shared/types/` if 2+ features use them), **grouped by topic** into `<topic>.types.ts`. User decision 2026-12-15: not one file per type. UPPER_SNAKE_CASE constants go in `consts/` folders.
- Direct imports only. No `index.ts` barrels.
- File names: lowercase kebab-case. CSS classes: lowercase kebab-case, no IDs.
- Private members get a `_` prefix. Signals get a `$` prefix, and private signals `_$`. Booleans get an `is` prefix.
- Explicit `public`/`private`/`protected` on every class member. Always brace `if`. No `let`, `for` or `while`.
- Clickable elements use `<button>`. Navigation links use `<a>`.
- Every component has 3 files, `.ts` + `.html` + `.scss` (even an empty one), with `templateUrl` and `styleUrl`. No inline templates or styles.
- SCSS nesting mirrors the HTML. No `!important`; use `ViewEncapsulation.None` for ng-zorro overrides.
- **Out of scope (user decision):** moving Hebrew UI strings into `*.label-map.ts`, removing magic numbers, CSS-unit rules, Buster's color palette, PrimeNG.

## Review Focus

There are no unit tests (Buster: no spec files), so the build and a visual check are the tests. These are the places a refactor is most likely to break the app without breaking the build:

1. **Styles that stop matching after moving into components (Tasks 6–7).** Angular's emulated encapsulation scopes selectors, so a rule that targeted a child component's DOM or an ng-zorro overlay (the dropdown and date-picker panels render in `body`) silently stops applying. Expected: each screen looks the same before and after. Check: screenshot comparison per screen (Task 6, step 1 and step 5).
2. **The legacy keyboard and tour engines (`keyboard.engine.ts`, `tour.engine.ts`)** select elements by CSS class and read `window.STState`. Renaming classes or state keys breaks them silently. Expected: keyboard navigation (Tab between zones, arrow keys) and the tour still work. Check: Task 6 step 5 and Task 12 step 3 include a manual keyboard pass. Store/state property names are **not** renamed by Task 10.
3. **`div`/`span` → `button` (Task 11).** A `<button>` has default padding, border and background, and inside a `<form>` it submits. Expected: no visual change, nothing submits. Check: every new button gets `type="button"` plus a reset class (step 2 of Task 11).
4. **`for`/`while` → array methods (Task 12).** Loops with `break`, `continue`, early `return` or `await` change meaning when converted to `forEach`. Expected: identical results. Check: convert those to `some`/`find`/`reduce`, or to recursion for `while`. Each converted loop that had a `break`/`return` is listed in the commit message.
5. **Signal renames (Task 10)** have to update the template bindings in the `.html` files too. Expected: no template errors. Check: `strictTemplates` is on, so `ng build` fails on any missed binding.

---

## Target folder structure (decided here, used by Tasks 2–4)

```
src/app/
├── core/
│   ├── api/  data/  domain/  state/  ui-state/  services/   (as today)
│   ├── routes/            ← ui/pages/* (profile, queues)
│   ├── types/  consts/    ← core-wide types and constants
├── features/
│   ├── layout/            ← organisms: nav-drawer, top-bar (+global-search-panel); templates/details-slot → layout/organisms
│   ├── chats/             ← organisms: chat-list, cx-result-list, subject-list
│   ├── conversation/      ← organisms: conversation, message
│   ├── details/           ← organisms: details-pane, file-viewer
│   ├── search/            ← organisms: search-window, query-builder, facets, smart-summary
│   └── queues/            ← organisms: queue-board
│       each feature: atoms/ molecules/ organisms/ types/ consts/
├── shared/
│   ├── atoms/             ← all of ui/atoms/*
│   ├── molecules/         ← ui/molecules/* that 2+ features use
│   └── types/  consts/
src/mock-server/           (stays where it is, gets types/ consts/ the same way)
```

**Molecule placement rule:** a molecule that only one feature (or route) imports moves into that feature's `molecules/`. Otherwise it goes to `shared/molecules/`. From the current import graph: `chat-row`, `read-ticks` → chats; `deep-link`, `msg-extras` → conversation; `app-picker`, `date-picker`, `link-panel`, `saved-menu`, `virtual-list` → layout; `query-inputs` → search. Everything else (`attachment`, `capsules`, `context-menu`, `infinite`, `nick-editor`, `nick-tag`, `person-name`, `skeletons`, `toasts`) → shared. If the actual import graph at execution time disagrees, the graph wins. Note it in the commit.

**Path aliases** (`tsconfig.json`): replace `@ui/*` with `@features/*` → `src/app/features/*` and `@shared/*` → `src/app/shared/*`. Keep `@core/*` and `@mock/*`.

---

### Task 1: Project CLAUDE.md, Prettier config, one formatting pass

**Files:**
- Create: `CLAUDE.md`. Adapted from Buster's `app/client/CLAUDE.md`: keep Folder Structure, Atomic Design, Conventions, SCSS Rules, Naming Conventions and Code Style. Replace PrimeNG/Aura with ng-zorro, drop Buster's page specs and palette, add "Hebrew strings → label-map: deferred".
- Create: `.prettierrc` (Global Constraints values). Create `.prettierignore` with `dist`, `.angular`, `node_modules`.
- Modify: `package.json`. Add the devDependency `prettier` and the script `"format": "prettier --write \"src/**/*.{ts,html,scss}\""`.

- [ ] **Step 1:** Add the three files and the script, then run `npm i -D prettier`.
- [ ] **Step 2:** Run `npm run format`.
- [ ] **Step 3:** Run `npx ng build`. Expected: `Application bundle generation complete`, no `ERROR`.
- [ ] **Step 4:** Commit: `chore: add CLAUDE.md and prettier config, format src`.

### Task 2: Restructure folders to core / features / shared

**Files:** move everything under `src/app/ui/` according to the target structure above. Modify `tsconfig.json` paths. Delete `src/mock-server/corpus/index.ts` (barrel) and point its importers at `base.corpus.ts` / `extended.corpus.ts` / `queue-feed.corpus.ts`, or move its `buildCorpus` into `corpus-builder.ts` if it holds logic.

**Interfaces:** Produces the aliases `@core/*`, `@features/*`, `@shared/*` and `@mock/*`. `@ui/*` no longer exists.

- [ ] **Step 1:** Extend `/private/tmp/claude-501/s/513555947584/scratchpad/rename.mjs` (it resolves every import before rewriting it) so it supports moves across directories, and rewrites to the alias form when the target is under an alias root.
- [ ] **Step 2:** Write the move list (old dir → new dir) from the target structure and run it.
- [ ] **Step 3:** Run `grep -rn "@ui/" src` (expected: no output) and `find src -name index.ts` (expected: no output).
- [ ] **Step 4:** Run `npx ng build`. Expected: green.
- [ ] **Step 5:** Commit: `refactor: restructure into core, features and shared`.

### Task 3: Types into types/ folders, grouped by topic

**Files:** every `*.types.ts` created in commit 24080fe is split up and deleted. Each `export type X` goes into `<owner>/types/<kebab-of-X>.type.ts`, where the owner is the feature, `core`, `shared` or `mock-server` according to the 2+-features rule. Types in `core/models/` become `core/types/`.

- [ ] **Step 1:** Write `split-types.cjs` (TS compiler API). For each `.types.ts` file, emit one file per type alias. Each file imports only the names it references. Update every importer to import each name from its own file.
- [ ] **Step 2:** Run it, then `find src -name '*.types.ts'`. Expected: no output.
- [ ] **Step 3:** Run `grep -rLE "^export type " $(find src -path '*/types/*.type.ts')`. Expected: no output (every file in types/ exports a type).
- [ ] **Step 4:** Run `npx ng build`. Expected: green.
- [ ] **Step 5:** Commit: `refactor: one type per file in types/ folders`.

### Task 4: Constants into consts/ folders

**Files:** every `*.consts.ts` moves to `<owner>/consts/<topic>.consts.ts`, where the topic is the source file's base name (e.g. `core/consts/queues.consts.ts`).

- [ ] **Step 1:** Move with the Task 2 script and update the importers.
- [ ] **Step 2:** Run `find src -name '*.consts.ts' -not -path '*/consts/*'`. Expected: no output.
- [ ] **Step 3:** Run `npx ng build`. Expected: green.
- [ ] **Step 4:** Commit: `refactor: constants into consts/ folders`.

### Task 5: One component per file, 3 files per component

**Files:** each of the 11 `*.components.ts` files is split into `<kebab-of-selector-without-st->.component.ts`. Every component (98) gets a `.html` (from `template:`) and a `.scss` (from `styles:`, or empty), with `templateUrl` and `styleUrl`. Small non-component helpers left in those files (e.g. `Infinite` in `infinite-scroll.component.ts`) move to `<name>.util.ts`.

- [ ] **Step 1:** Write `split-components.cjs` (TS compiler API). For each `@Component` class, write its own `.ts` with the imports it uses. Write the template literal unescaped into `.html` (watch for `\``, `\${` and backslashes), and write `styles` into `.scss`.
- [ ] **Step 2:** Run it. Then `grep -rlE "^\s*(template|styles):" src/app` (expected: no output) and `find src/app -name '*.components.ts'` (expected: no output).
- [ ] **Step 3:** Run this check that every component has 3 files: `for f in $(find src/app -name '*.component.ts'); do b=${f%.ts}; [ -f $b.html ] && [ -f $b.scss ] || echo MISSING $b; done`. Expected: no output.
- [ ] **Step 4:** Run `npm run format`, then `npx ng build`. Expected: green.
- [ ] **Step 5:** Commit: `refactor: one component per file with separate html and scss`.

### Task 6: Move global SCSS into component styles

**Files:** `src/styles/organisms/*`, `molecules/*`, `atoms/*`, `pages/*` and `base/_helpers.scss` are distributed into the `.scss` of the components that render those classes. These stay global in `src/styles/` (allowed by the spec: CSS variables, scrollbar): `base/_tokens.scss`, `_fonts.scss`, `_zorro-bridge.scss`, and scrollbar rules.

- [ ] **Step 1: Baseline screenshots.** Run `npm start` and take screenshots of: the main screen (chat list + conversation + details), the open file viewer, the search window with the query builder, the queues page, the profile page, the top-bar dropdowns (app, date, saved, link), the context menu, a toast, and the tour hub. Save them to the scratchpad `baseline/`.
- [ ] **Step 2:** For each global partial, find which component templates use each selector (grep the class names in the `.html` files). Move each rule block into that component's `.scss`, nested to mirror its HTML. A rule used by 2+ components, or one that styles content rendered outside the component (ng-zorro overlays, `[innerHTML]`, the engines' injected DOM), goes into the owning component with `ViewEncapsulation.None` and the selector nested under the component's host class. Do one partial per commit-sized chunk: organisms, then molecules, atoms, pages.
- [ ] **Step 3:** After each chunk run `npx ng build`. Expected: green, and no "unused selector" or budget errors.
- [ ] **Step 4:** Remove the moved partials from `_index.scss`. Run `ls src/styles`. Expected: only `_fonts.scss`, `_index.scss`, `_zorro-bridge.scss`, `base/_tokens.scss` and the scrollbar rules remain.
- [ ] **Step 5:** Retake every screenshot from step 1 and compare them. Expected: identical. Keyboard pass: Tab through the zones and use the arrow keys in the chat list; the focus ring and highlight show as before.
- [ ] **Step 6:** Commit (one per chunk): `refactor(styles): move <chunk> styles into components`.

### Task 7: No `!important`

- [ ] **Step 1:** For each of the 16 `!important` uses, raise the specificity under the component host, or use `ViewEncapsulation.None` for ng-zorro overrides. Check: `grep -rn '!important' src`. Expected: no output.
- [ ] **Step 2:** Build, then re-check the affected screens against the Task 6 baseline.
- [ ] **Step 3:** Commit: `refactor(styles): remove !important`.

### Task 8: Add the ESLint setup (needed by Tasks 9–12)

**Files:** run `ng add @angular-eslint/schematics`, which creates `eslint.config.js`. Add the `"lint": "ng lint"` script.

Rules (all `error`):
- `@typescript-eslint/explicit-member-accessibility`: `{ accessibility: 'explicit', overrides: { constructors: 'no-public' } }`
- `curly`: `'all'`
- `no-restricted-syntax`: `ForStatement`, `ForInStatement`, `ForOfStatement`, `WhileStatement`, `DoWhileStatement`, `VariableDeclaration[kind='let']`
- `@typescript-eslint/naming-convention`: private members `leadingUnderscore: 'require'`; boolean variables and properties prefix `is`; class properties whose type is `Signal`/`WritableSignal`/`InputSignal`/`ModelSignal` prefix `$` (private: `_$`); UPPER_CASE allowed for `const`
- `@angular-eslint/template/click-events-have-key-events` and `@angular-eslint/template/interactive-supports-focus` (these flag clickable `div`/`span`)
- `@typescript-eslint/consistent-type-definitions`: `'type'`
- `@typescript-eslint/no-restricted-imports`: patterns `**/index`

Exclude the two legacy engines (`// @ts-nocheck`, ported verbatim) from the loop and `let` rules only, by adding a config override for `src/app/core/services/engines/*`. **Ask the user before Task 12** whether the engines should be converted too. The earlier approval said "engines included", but they are 850 lines of prototype DOM code that nothing tests.

- [ ] **Step 1:** Add the config. Run `npm run lint > lint-baseline.txt` and record the count per rule. Expected: errors only for the rules that Tasks 9–12 fix.
- [ ] **Step 2:** Commit: `chore: add eslint with Buster convention rules`.

### Task 9: Access modifiers and the `_` private prefix

- [ ] **Step 1:** Run `npx eslint --fix` for `explicit-member-accessibility`: add `public` where nothing is written. Members used from a template must stay `public` or `protected`.
- [ ] **Step 2:** Rename private members to `_name` using the TS language service rename (`ts.LanguageService.findRenameLocations`), never a text replace. Private members can't appear in templates, so this is safe.
- [ ] **Step 3:** Run `npm run lint` (expected: no `explicit-member-accessibility` errors and no private-naming errors), then `npx ng build` (expected: green).
- [ ] **Step 4:** Commit: `refactor: explicit access modifiers and _ private prefix`.

### Task 10: `$` signal prefix and `is` boolean prefix

**Scope:** class members of components, services and the store. **Not** the keys of `AppState` or anything the engines read via `window.STState`, which would break the legacy layer.

- [ ] **Step 1:** Write `rename-members.cjs` with the TS language service. Find class properties whose type is a signal → `$name` (private `_$name`), and boolean properties → `isName` (unless they already start with `is`/`has`/`can`). Rename in the `.ts` files.
- [ ] **Step 2:** Rename the template usages. The language service doesn't cover `.html`, so for each renamed member of component C, replace `\bname\b` in `C.component.html` only. A token that is also a local template variable (`@for (name of …)`, `let-name`) has to be checked by hand. The script lists those.
- [ ] **Step 3:** Run `npx ng build`. Expected: green (`strictTemplates` catches any missed binding). Then `npm run lint`. Expected: no naming-convention errors.
- [ ] **Step 4:** Smoke test: `npm start`, then click through every screen from the Task 6 list.
- [ ] **Step 5:** Commit: `refactor: $ prefix for signals, is prefix for booleans`.

### Task 11: Clickable `div`/`span` → `<button>`, nav → `<a>`

- [ ] **Step 1:** Add a global reset class `.btn-reset { all: unset; box-sizing: border-box; cursor: pointer; display: <the original display>; }`, kept in the global tokens/helpers as an allowed exception, or a mixin in `_tokens.scss`.
- [ ] **Step 2:** Convert each of the 69 `(click)` on a `div`/`span` to `<button type="button" class="btn-reset …">`, keeping all classes and bindings. Use `<a>` for elements that switch page (nav-drawer items).
- [ ] **Step 3:** Run `grep -rnE '<(div|span)[^>]*\(click\)' src/app`. Expected: no output. Then `npm run lint`. Expected: no template a11y errors.
- [ ] **Step 4:** Compare screenshots with the Task 6 baseline. Keyboard pass.
- [ ] **Step 5:** Commit: `refactor: use button and a for clickable elements`.

### Task 12: Braces, no `let`/`for`/`while`

- [ ] **Step 1:** Run `npx eslint --fix --rule 'curly: [error, all]'`.
- [ ] **Step 2:** Replace `let` with `const` where it's never reassigned (`prefer-const --fix`). Rewrite the remaining `let` and every loop by hand: `for` → `forEach`/`map`/`filter`/`reduce`; `break`/early `return` → `some`/`find`/`findIndex`; `while` → recursion or `Array.from({ length })`. Do it file by file, and build after each file.
- [ ] **Step 3:** Run `npm run lint`. Expected: **0 errors** in total. Then `npx ng build`. Expected: green. Keyboard and tour pass in the browser.
- [ ] **Step 4:** Commit: `refactor: always brace if, no let/for/while`. The commit body lists the loops that had `break` or `return`.

### Task 13: Final check

- [ ] **Step 1:** Run `npm run lint && npx ng build && npm run format -- --check`. Expected: all clean.
- [ ] **Step 2:** Do a full screenshot comparison against the baseline.
- [ ] **Step 3:** Update `README.md`'s folder description to match the new structure, then commit `docs: update README structure`.
