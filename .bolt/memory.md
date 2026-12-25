# Project memory

## Product intent & audience

- React (Vite) web app under `src/`, with pages for alerts, drivers, groups, media, and objects (incl. live unit tracking: `LiveUnits`, `LiveTime`, `ObjectsSort`, `ObjectsShared`).
- Appears to be a fleet/tracking portal ("tracclink" portal), with backend API and WebSocket endpoints.

## Brand personality & voice

- No info yet.

## Visual design & UX direction

- No explicit design directives yet; UI/colors/fonts are not to be changed during maintenance work (per user instruction).

## Decisions, constraints & rationale

- Backend endpoints: `DEFAULT_BACKEND_URL` = `https://portal.tracclink.online`, `DEFAULT_BACKEND_WS_URL` = `wss://portal.tracclink.online` in `vite.config.js` (env vars may override); used for API and socket proxies. `allowedHosts: true` set on both dev server and preview server. `proxyCommon`, `cookieDomainRewrite`, and plugins unchanged.
- User expects the dev server to be restarted after config changes; note the dev server restarts via the Bolt preview control, not from the agent.
- File naming convention: components/pages use PascalCase files (`AlertTitles.js`, `ObjectsSort.js`, `Index.js` for folder entry points, `StatusCard.jsx`); imports must match real file names exactly — never rename files; fixes limited to import paths.
- Directory imports to page folders resolve via `Index.js` (e.g. `../pages/alerts` → `../pages/alerts/Index` in `MainPage.jsx`).
- Build tooling: npm scripts (`npm run build`); pre-existing bundle-size warnings are tolerated; build passes.
- Scope discipline: user makes narrow, file-scoped requests ("edit only X, nothing else"); strict adherence to stated boundaries required.

## Open questions & assumptions

- Case-sensitivity import fixes suggest development on case-insensitive filesystems but possible Linux-like CI — confirm.
- No broader refactors desired; scope is incremental fixes only.