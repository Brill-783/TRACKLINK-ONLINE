# Project memory

## Product intent & audience

- React (Vite) web app under `src/`, with pages for alerts, drivers, groups, media, and objects (incl. live unit tracking: `LiveUnits`, `LiveTime`, `ObjectsSort`, `ObjectsShared`).
- No explicit product/audience info yet.

## Brand personality & voice

- No info yet.

## Visual design & UX direction

- No explicit design directives yet; UI/colors/fonts are not to be changed during maintenance work (per user instruction).

## Decisions, constraints & rationale

- File naming convention: components/pages use PascalCase files (`AlertTitles.js`, `ObjectsSort.js`, `Index.js` for folder entry points, `StatusCard.jsx`); imports had drifted to lowercase and were corrected to match real file names exactly.
- Constraint: never rename files; fixes must be limited to import paths — no logic, UI, color, or font changes.
- User expects `npm run build` to be run and its result reported after such fixes; build passes (only pre-existing size warnings).
- Build tooling: npm scripts (`npm run build`); pre-existing bundle-size warnings are tolerated.
- Directory imports to page folders resolve via `Index.js` (e.g. `../pages/alerts` → `../pages/alerts/Index` pattern in `MainPage.jsx`).

## Open questions & assumptions

- Case-sensitivity mismatch suggests imports were written on a case-insensitive filesystem (macOS/Windows) but builds on Linux-like CI may fail without these fixes — confirm CI environment.
- No broader refactors desired yet; scope is incremental fixes only.