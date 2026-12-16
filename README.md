# smalltalk-client

An Angular 19 + ng-zorro-antd port of the Smalltalk prototype ([BiggieGrin/small](https://github.com/BiggieGrin/small)): an RTL, Hebrew-first workspace for chat search, files and saved-search queues. Data comes from [smalltalk-server](https://github.com/hadar-pugatzky/smalltalk-server) (NestJS + MongoDB); `ng serve` proxies `/api` to it on port 3000. Start MongoDB and the server first (see its README/CLAUDE.md).

## Run

```bash
npm install
npm start          # ng serve on http://localhost:4200
npm run build      # production build into dist/smalltalk
npm run lint       # ESLint with the convention rules
npm run format     # Prettier over src/
```

Requires Node 20.11 or later; Angular 19 is the newest major that runs on Node 20.12. To move to a newer Angular, upgrade Node to 22 first, then run `ng update @angular/core@20 @angular/cli@20 ng-zorro-antd@20` one major at a time.

## Structure (atomic design, per feature)

```
src/app/
  core/            singletons and app-wide logic
    api/             search API client state
    data/            corpus database (apps, subjects, chats, messages, files)
    domain/          query engine, queues, capsules, saved searches, shared utils
    state/           AppStore — signal state + dispatch({type,...}) reducer
    ui-state/        skeleton clock
    services/        context menu, legacy bridge, tour; engines/ = keyboard + tour DOM engines
    routes/          page views: profile, queues
    types/  consts/  core types (<topic>.types.ts) and constants
  features/        each feature owns its atoms/ molecules/ organisms/ types/ consts/
    chats/           chat and subject lists
    conversation/    message stream, deep links
    details/         details pane, file viewer
    layout/          nav drawer, top bar, panes
    queues/          saved-search queue board
    search/          search window, query builder, facets
    smart-summary/   chat summary
  shared/          only items used by 2+ features
    atoms/           icon, avatar, skeleton, highlight, portal, outside-click …
    molecules/       capsules, app picker, person name, infinite / virtual list …
    types/  consts/
  app.component.ts the shell (layout, panes, overlays, global shortcuts)
src/mock-server/   complex-search mock (complex-search.api.ts), until it moves to the server
src/styles/        global only: fonts, tokens (CSS variables), ng-zorro bridge; component styles sit with each component,
                   app-wide rules in app.component.scss
```

Path aliases: `@core/*`, `@features/*`, `@shared/*`, `@mock/*`. Coding conventions are in `CLAUDE.md`.

## Notes

- **State:** a single `AppStore` (Angular signals) uses the prototype's action names, so the original keyboard and tour engines run unchanged. `LegacyBridge` exposes them through `window.STState` / `STDispatch`.
- **Queues page:** the saved-search queue board.
- **Not ported:** the "רמז" AI agent, the dev Tweaks panel and MegaMind (research questions).
- **Persistence:** UI preferences, nicknames and the board layout are kept in `localStorage`. Clear it to reset the demo.
