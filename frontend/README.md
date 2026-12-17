# Frontend (Angular)

Angular 22, standalone components, signals, SCSS. No UI or chart library.

```bash
npm install
npm start          # http://localhost:4200 — /api is proxied to http://localhost:3000 (proxy.conf.json)
npm run build
```

## Structure
- `src/app/core/` — API service, auth service (JWT in `sessionStorage`), HTTP interceptor, route guards, types
- `src/app/pages/` — `login`, `queue` (list + filters), `report-detail` (decision), `stats`, `audit` (admin only)
- `src/app/shared/` — pager component

Decision in 3 clicks: **Review** (queue) → pick an action → **Confirm** (after typing the written reason).
