# Smalltalk (Angular port)

An Angular 19 + ng-zorro-antd port of the Smalltalk prototype ([BiggieGrin/small](https://github.com/BiggieGrin/small)): an RTL, Hebrew-first workspace for chat search, files and saved-search queues. There is no server. All data comes from a seeded in-memory mock backend.

## Run

```bash
npm install
npm start          # ng serve on http://localhost:4200
npm run build      # production build into dist/smalltalk
```

Requires Node 20.11 or later; Angular 19 is the newest major that runs on Node 20.12. To move to a newer Angular, upgrade Node to 22 first, then run `ng update @angular/core@20 @angular/cli@20 ng-zorro-antd@20` one major at a time.

## Structure (atomic design)

```
src/app/
  core/
    api/         mock search API (complex search runs with a simulated delay)
    data/        seeded mock database: apps, subjects, chats, messages, files
    domain/      queues, capsules, saved searches
    state/       AppStore — signal state + dispatch({type,...}) reducer
    services/    context menu, legacy bridge, tour; engines/ = keyboard + tour DOM engines
  ui/
    atoms/       icon, avatar, skeleton, highlight, portal, outside-click …
    molecules/   chat row, capsules, date picker, context menu, toasts, infinite list …
    organisms/   nav drawer, top bar, chat list, conversation, details, file viewer,
                 search window + query builder, facets, queue board
    templates/   details slot
    pages/       profile, queues
  app.component.ts   the shell (layout, panes, overlays, global shortcuts)
src/styles/      Smalltalk look, layered over ng-zorro (_zorro-bridge.scss maps the tokens)
```

## Notes

- **State:** a single `AppStore` (Angular signals) uses the prototype's action names, so the original keyboard and tour engines run unchanged. `LegacyBridge` exposes them through `window.STState` / `STDispatch`.
- **Queues page:** the saved-search queue board.
- **Not ported:** the "רמז" AI agent, the dev Tweaks panel and MegaMind (research questions).
- **Persistence:** UI preferences, nicknames and the board layout are kept in `localStorage`. Clear it to reset the demo.
