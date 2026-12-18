# ByMap Moderation Console (PRD-01)

Mini web console to process user reports on posts: a moderation queue, decisions with a written reason,
an append-only audit log and statistics.
Node.js / Express + MongoDB (Mongoose) + Angular. All data is synthetic.

## Demo

![Demo of the console](docs/demo.gif)

A 30-second tour: the moderation queue in table and cards view, search and quick filters, a decision in three clicks (open a
report, choose an action, confirm with a written reason), the statistics page, the campaign send plan for a city (quiet hours,
control group), the audit log showing the decision that was just made, and the interface in French with the light theme.

## Install

**Prerequisites:** Node.js **22.22+** (Angular 22 requirement; the API alone runs on Node 20), npm, Docker (or a local MongoDB 6+).

```bash
git clone https://github.com/mressid/bymap-moderation.git && cd bymap-moderation

# 1. configuration (the .env file is git-ignored)
cp .env.example .env            # then replace JWT_SECRET with a long random string,
                                # and choose SEED_DEMO_PASSWORD (the password of the demo accounts)

# 2. database
docker compose up -d mongo

# 3. API (http://localhost:3000)
cd backend
npm install
npm run seed                    # wipes the database and loads the demo data
npm run dev

# 4. UI (http://localhost:4200), in another terminal
cd frontend
npm install
npm start                       # /api is proxied to localhost:3000
```

**Everything in Docker for the API** (MongoDB + API, then seed inside the container):

```bash
cp .env.example .env            # set JWT_SECRET and SEED_DEMO_PASSWORD
docker compose up -d --build
docker compose exec api npx ts-node src/seed/seed.ts
cd frontend && npm install && npm start
```

The API runs from a built image: after changing backend code, run `docker compose up -d --build api` again,
otherwise the container keeps serving the old code (the UI then fails on fields the old API does not return).

**Tests:** `cd backend && npm test` (needs no database: tests start an in-memory MongoDB; the first run downloads
the MongoDB binary once, about 175 MB).

## Demo accounts

Created by `npm run seed`. All accounts share one demo password, which is **not in the code**: it is the value of
`SEED_DEMO_PASSWORD` in your `.env` (the seed refuses to run without it, and never prints it). The committed
`.env.example` suggests a value for a quick start.

| Role | Email | Can do |
|---|---|---|
| admin | `admin@demo.test` | everything, including suspending accounts and reading the audit log |
| moderator | `moderator1@demo.test`, `moderator2@demo.test` | queue, decisions (except suspend), statistics |
| user | `user1@demo.test` … `user47@demo.test` | authors and reporters in the data; **cannot log in** to the console |

## Extensions

The brief asks for one or two extensions. All three are done: **A**, **B** and **C**.

| | Extension | Status |
|---|---|---|
| A | Simulated notification campaign (audience by city / zone, audience size, quiet hours 22:00 to 08:00 Tunis, max 2 per user per 24 h, send plan, unit tests on quiet hours and the cap, nothing really sent) | done, see "Notification campaigns" in the technical choices |
| B | Control group of 10%, reproducible (seeded random) | done, see "Control group" in the technical choices |
| C | GitHub Actions CI | done: `.github/workflows/ci.yml` runs the backend on Node 20 and 22 (build and 95 tests), the frontend on Node 22 (production build and 14 tests), builds the Docker image of the API, and runs an informational `npm audit` |

The workflow ran on GitHub with all its jobs green. I also ran the same steps in a fresh clone of the repository
(`npm ci`, build, tests, Docker build and seed) and they passed.

## Seed data

3 cities (Tunis, Sfax, Sousse), 10 zones, 50 users (1 admin, 2 moderators, 47 users), 200 posts, 60 reports on 45 posts
spread over the last 30 days (15 per reason: spam, scam, hateful, other). About 55% of reported posts are already decided
(34 closed reports) so that statistics and the audit log are not empty. The seed uses a fixed random seed:
the same data is generated every time.

## Data schema

City 1..n Zone 1..n Post; a Post has one author (User); a Report points to one Post and one reporter (User).

| Collection | Fields |
|---|---|
| **City** | `name` (unique) |
| **Zone** | `name`, `city` → City |
| **User** | `email` (unique), `passwordHash` (bcrypt), `role` admin / moderator / user, `status` active / warned / suspended, `warnings` (count), `createdAt`, `updatedAt` |
| **Post** | `author` → User, `zone` → Zone, `text`, `status` visible / removed, `createdAt`, `updatedAt` |
| **Report** | `post` → Post, `reporter` → User, `city` → City *(denormalized, see below)*, `reason` spam / scam / hateful / other, `status` open / closed, `decision` `{action, reason, by, at}`, `createdAt`, `closedAt` |
| **AuditLog** | `actor` → User, `action`, `targetType`, `targetId`, `reason`, `before`, `after`, `at` |

Handling time of a report = `closedAt − createdAt`.

## API

All routes are under `/api`. Errors are JSON `{ "error": "..." }` (400 invalid input, 401 not authenticated,
403 forbidden, 404 not found, 405 method not allowed, 409 conflict).

| Method and route | Who | Description |
|---|---|---|
| `GET /health` | public | liveness check |
| `POST /auth/login` | public | `{email, password}` → `{token, user}`; staff only |
| `GET /reports` | admin, moderator | filters `status`, `reason`, `city` (id), `q` (words in the post text), `page`, `limit` (max 100); **oldest → newest** |
| `GET /reports/:id` | admin, moderator | the report with its post, author, zone, city and the number of open reports on that post |
| `POST /reports/:id/decision` | admin, moderator | `{action, reason}`; action = `dismiss`, `remove_post`, `warn_author`, `suspend_author` (**admin only**) |
| `GET /cities` | admin, moderator | cities for the UI filter |
| `GET /stats?days=30` | admin, moderator | received / processed per day and per city, mean handling time (overall and per day), open backlog (count, oldest) |
| `POST /campaigns/preview`, `POST /campaigns`, `GET /campaigns`, `GET /campaigns/:id` | **admin** | simulated notification campaigns: the plan (audience, quiet hours, 2 per 24 h cap, sends per hour) is computed, then saved on create |
| `GET /zones` | admin, moderator | zones, for the campaign form |
| `GET /audit-logs` | **admin** | paginated, newest first. Any other method answers 405: the log is append-only |

**Decision rules**
- `reason` is mandatory: trimmed, 5 to 500 characters.
- `remove_post`, `warn_author` and `suspend_author` close **all open reports of the post**.
- `dismiss` closes **only the report being decided**: saying "this report is unfounded" should not silently dismiss a
  different report on the same post (see Technical choices).
- A closed report cannot be decided again (409). Staff accounts cannot be warned or suspended through a report.
- Each decision writes one audit entry with who, what, when, the reason and the state before / after.

## Technical choices

- **Layers:** `routes/` (HTTP + zod validation) → `services/` (business rules: `moderation.ts`, `stats.ts`, `audit.ts`)
  → `models/` (Mongoose). Middleware handle auth, roles, errors and timeouts. Small files, one job each.
- **Types and constants in their own files:** backend `src/constants.ts` (allowed values, business rules, time units,
  timeouts) and `src/types.ts`; frontend `core/constants.ts` (storage keys, page sizes, durations, cache rules) and
  `core/types.ts`. The schemas, zod validation and TypeScript types all derive from the same constant lists, so a
  value (for example a report reason) is defined once.
- **Named predicates instead of inline comparisons:** `utils/predicates.ts` (backend) and `core/predicates.ts`
  (frontend) hold small helpers such as `isAdmin(user)`, `isStaff(user)`, `isOpen(report)`, `isDismiss(action)`,
  `isNull(value)`, so the code reads `if (!isAdmin(actor))` instead of repeating `actor.role !== 'admin'`.
  Theme, language and view mode have type guards (`isTheme`, `isLang`, `isViewMode`) built from the constant lists.
- **Timeouts:** backend: MongoDB connection (5 s) and socket (30 s), `maxTimeMS` (10 s) on the list, search and stats
  queries, and a middleware that answers 503 when a request lasts more than 15 s. Frontend: an interceptor fails any
  API call that gets no answer within 15 s, and the UI shows a translated "the server took too long" message.
- **Frontend cache (`core/cache/`):** GET answers listed in `CACHE_RULES` are cached in the browser: cities for 5 min,
  statistics for 30 s, queue pages for 15 s. A hit is instant (no request, no progress bar), so going back to a tab or
  page is immediate. Any write (a decision, a login) clears the whole cache, and so does logging out, so nothing stale or
  belonging to another user is ever shown. The audit log and the report detail are never cached.
  **The cache solution is pluggable:** the app only knows the `CacheStore` interface, injected through the `CACHE_STORE`
  token. `provideCache()` in `app.config.ts` picks the solution (`memory`, built on the `lru-cache` library, with a
  per-entry time to live and least-recently-used eviction, or `none` to switch caching off). To use another solution
  (for example `sessionStorage`), write a class that implements `CacheStore` and provide it for the token.
- **Right panel and "coming soon" entries:** the dashboard has a right-hand panel (hidden below 1280 px) with widgets that
  use existing data and features: Tunis clock, today's figures and open backlog, workload by city (the statistics call,
  shared with the queue through the cache), quick filters that jump to the queue by reason, a decision guide and (for
  admins) a shortcut to the campaigns. One dashed card (team activity) and the greyed-out sidebar entries with a "Soon"
  badge (zones, rules, team, users, settings, help, feedback) are placeholders for features that do not exist yet: they
  are disabled and labelled as such. On short windows the sidebar tightens step by step (and hides the "Soon" entries
  under 600 px of height) so that it never has to scroll. The sidebar is built from one list (`NAV_SECTIONS` in `core/constants.ts`).
- **Notification campaigns (extension A, simulated):** an admin page plans a notification for everybody, one city or one zone
  and shows the *send plan* before anything is saved. Audience = regular users who are not suspended (each user has a home
  zone; a city is reached through its zones). Two rules decide when each user is notified: no notification during the quiet
  hours (22:00 to 08:00, Tunis time) and at most 2 per user in any 24 hours. The cap counts the notifications already sent
  **and those planned by earlier campaigns**, which is why creating a campaign stores one simulated `Notification` per user.
  A send blocked by a rule is pushed to the first allowed moment (the oldest notification leaves the 24 h window, then the
  quiet hours are applied again), and the plan says why (quiet hours / cap). The rules are pure functions (`quietHours.ts`,
  `sendPlan.ts`) without any database access, unit tested; **nothing is ever really sent**.
- **Control group (extension B):** when a campaign is created, 10% of its audience can be kept out of the sending, so that the
  effect of the campaign can be measured afterwards by comparing them with the users who were notified. The choice is random
  **but reproducible**: the audience is sorted (so the database order does not matter), shuffled with a generator driven by a
  *seed* (FNV-1a to turn the seed text into a number, then mulberry32, about 15 lines in `utils/seededRandom.ts`, no
  library) and the first 10% are taken. The same audience and the same seed always give the same group. The group is chosen
  **before** the send plan, so its users get nothing and never count in the 2-per-24 h cap. The seed is typed (or generated)
  on the form, used by the preview and saved with the campaign together with the list of control users. It can be switched
  off with a checkbox.
- **Cards or table:** the queue can be shown as a table or as cards (switch at the top right of the list); the choice is
  remembered in `localStorage`.
- **Decision without transaction:** the docker MongoDB is a standalone node, which has no multi-document transactions.
  The decision first closes the target report with one atomic `findOneAndUpdate({status: 'open'})`. Two moderators
  deciding at the same time: one wins, the other gets 409, and the effect (a warning, for example) is applied only once
  (covered by a test). The remaining steps are simple idempotent updates.
- **`dismiss` closes one report, not all:** my reading of "a decision on a post closes all open reports". A dismissal is a
  decision on a *report*, the other three are decisions on the *post or its author*. Switching to "close all" is one
  line in `services/moderation.ts`.
- **`city` copied onto Report:** it is derivable from Post → Zone → City but the city filter and per-city statistics
  then become a simple field match instead of a 3-level join. The price: one extra field to keep in sync (it never
  changes after creation).
- **Statistics in MongoDB:** the aggregation pipeline does the grouping and averaging. Days are bucketed in the
  `Africa/Tunis` time zone and missing days are filled with zeros so the table has no gaps.
- **Sort for pagination:** `createdAt` then `_id`, so pages stay stable when several reports share a timestamp.
- **Angular:** standalone components, signals (the app is zoneless, so state is held in signals), lazy-loaded pages,
  functional interceptor and guards. No UI, icon or chart library: icons, sparklines and the bar chart are small
  inline-SVG components in `src/app/shared/`.
- **Dashboard layout:** sidebar navigation (the Audit entry only exists for admins), a KPI strip with sparklines and
  7-day trends, status tabs, search + filters, and a table. Narrow screens collapse the sidebar to icons.
- **French / English:** a small home-made translation service (`core/i18n.ts`) instead of `@angular/localize`, so the
  language switches instantly without a reload. The language is a signal, texts use a `t` pipe, and dates and durations
  follow the language. The French dictionary is typed against the English one: a missing key does not compile.
  The choice is saved in `localStorage` (default: browser language).
- **Loading feedback and motion:** one HTTP interceptor drives a thin progress bar at the top of the page (shown only
  if a request lasts more than 120 ms, kept at least 400 ms, so it never flickers). Tables, KPI cards and the detail
  page show shimmering skeletons while loading, buttons show a spinner, pages fade in on navigation and table rows
  appear in a short stagger. Everything is plain CSS and is disabled when the OS asks for reduced motion.
  **Deliberate delay:** the interceptor makes every API answer arrive after at least 250 ms (`MIN_LOADING_MS` in
  `core/min-duration.ts`, set it to 0 to remove it), so that fast answers do not flash the loading state.
- **Light / dark theme:** every colour is a CSS variable (`src/styles/_tokens.scss`); the dark theme only redefines the
  variables. The choice is saved, default is the OS preference, and a small script in `index.html` applies it before the
  first paint (no flash).
- **Pagination and performance:** pagination is server-side (the browser never receives more than one page; page size
  10 / 25 / 50, max 100 on the API). The queue sort is served by a compound index `(status, createdAt, _id)`, search uses
  a MongoDB text index, and list queries use `lean()` and populate only the fields they show. In the UI the search is
  debounced (300 ms) and a newer request cancels the previous one (`switchMap`), so a slow answer cannot overwrite a
  fresher one. The queue remembers its tab, filters and page when you open a report and come back.
- **Decision in 3 clicks:** Review (queue) → action button → Confirm. The written reason is typed in between and
  Confirm stays disabled until it has 5 characters.
- **bcryptjs** (pure JavaScript) instead of `bcrypt`: no native compilation, same algorithm and hash format.

## Security notes

- **Passwords:** bcrypt hashes only; the hash is never returned by the API.
- **Auth:** JWT signed with `JWT_SECRET` (the server refuses to start without it), 2 h lifetime, subject = user id,
  role in the payload. Missing or invalid token → 401; wrong role → 403.
- **Roles:** enforced on the server by middleware (`requireAuth`, `requireRole`). "Only an admin can suspend" is checked
  in the decision service because it depends on the request body. The Angular guards and hidden buttons are only UX.
- **Login errors:** wrong email and wrong password give the same 401, so accounts cannot be enumerated.
  Plain users (role `user`) cannot log in.
- **Input validation:** every body, query and id is validated with zod; a malformed id answers 400, not 500.
- **Audit log:** the code only ever calls `create()` on it; the route exposes `GET` only and answers 405 to
  `POST`/`PUT`/`PATCH`/`DELETE` (tested). Every decision and every login is logged.
- **Secrets:** none in the repo. `.env` is git-ignored, `.env.example` is committed. The demo password above is for
  synthetic data only.

## Known limits

- **No transaction** (standalone MongoDB): if the server crashes between closing the report and applying the effect, the
  report is closed without its effect. A replica set with a real transaction would remove this.
- **Audit log is append-only at API level only.** Someone with direct database access can still change it. Hash
  chaining or a database role without update/delete rights would harden it.
- **JWT in `sessionStorage`:** simple, but readable by any script running in the page (XSS). No refresh token, no
  revocation: a token stays valid until it expires, even if the account is changed afterwards.
- **No rate limiting** on `/auth/login` (would be `express-rate-limit` or a gateway), no `helmet` headers, no CORS
  configuration (the dev proxy makes it unnecessary; a deployment would serve UI and API from one origin).
- **Search matches whole words** (MongoDB text index, with stemming): "lotter" will not find "lottery". Partial-word
  search would need a different index (for example n-grams or Atlas Search). It looks at the first 1000 matching posts.
- **Every request is slowed to at least 250 ms on purpose** (smoother loading animations). That is a UX choice, not a
  performance feature: on a real deployment it should be tuned or removed.
- **Server error messages are in English**: the UI maps HTTP status codes to translated messages instead of showing them.
- **Frontend tests only cover the cache and the predicates** (14 unit tests); the rest of the UI I checked by hand in a browser (login, queue
  in table and cards view, search, pagination, decision, audit, stats, campaigns, French and English, light and dark). The city filter and the
  admin-only Suspend tile were not exercised in the browser; the permissions are covered by API tests.
- **Campaign cap under concurrency:** two campaigns created at the very same moment for the same users could both be
  planned before either is saved, and exceed 2 per 24 h. A transaction or a lock per user would prevent it (see the
  "no transaction" limit above). Nothing is really sent, so the impact is limited to the plan.
- **Control group:** the audience is split at creation time only; comparing the two groups afterwards (the actual measure of
  the effect) is not built. 10% is rounded, so an audience of fewer than 5 users has no control group.
- **Campaign history window:** the cap looks at notifications from 24 h before the start to 14 days after it; an audience of
  tens of thousands would call for a batched plan.
- `npm run seed` **wipes the database**: development only.
- Docker Compose runs MongoDB and the API; the Angular app is started with `npm start`.
- Statistics are computed on the fly by the API (the cache is in the browser only, 30 s): fine for this data size, not for
  millions of reports.
- **Browser cache can be a little stale:** a queue page can be up to 15 s behind another moderator's actions (a decision
  you make yourself clears it at once). Decisions are still checked by the API, which answers 409 on a closed report.
- The cache is per browser tab (memory): it does not survive a page reload.

## Tests

**Backend:** `cd backend && npm test`: 95 tests, Jest + Supertest on the real Express app, with `mongodb-memory-server`.
The test users get a random password generated at every run.
**Frontend:** `cd frontend && npx ng test --watch=false`: 14 unit tests (Vitest) on the cache and the predicates.

| File | Covers |
|---|---|
| `auth.test.ts` | login (valid, wrong password / unknown email give the same 401, invalid input, plain user refused); **permissions**: no token 401, bad token 401, moderator 403 / admin 200 on the audit log; audit log answers 405 to `POST`/`PUT`/`PATCH`/`DELETE` |
| `reports.test.ts` | oldest-first ordering and pagination, filters, detail view, mandatory reason (missing and blank), decision closes **all** open reports of a post, `dismiss` closes one, warn increments warnings, **moderator cannot suspend (403, nothing changed)** / admin can, decided twice → 409, two simultaneous decisions → one wins, audit entry with before / after |
| `stats.test.ts` | totals, per city, mean handling time, zero-filled days, window, validation |
| `dashboard.test.ts` | search by word (case-insensitive, combined with other filters), open backlog and oldest open report, mean handling time per day |
| `quietHours.test.ts`, `sendPlan.test.ts` | **extension A, unit tests**: quiet hours (22:00 and 08:00 boundaries, Tunis time, not server time), the 2-per-24 h cap (exactly 24 h, planned future sends), delays caused by the cap and by the quiet hours together, the plan summary |
| `campaigns.test.ts` | admin only (401/403), audience size (all / city / zone, suspended and staff excluded), plan with quiet hours and cap, the cap counted across campaigns, saving, audit entry, validation, listing, and the control group through the API (size, switch off, saved group reproducible from the seed, never notified) |
| `controlGroup.test.ts` | **extension B**: the seeded generator (same seed, same numbers), the 10% split (reproducible, independent of the input order, exact size, no overlap, fair over many seeds) |
| `predicates.test.ts` | the small helpers (`isAdmin`, `isStaff`, `isOpen`, `isNull`...) |
| `timeout.test.ts` | a request that exceeds the limit gets 503, a fast one is untouched |
| `health.test.ts` | health check; every model is registered at startup (regression: a missing import made the detail endpoint crash) |

## Usage de l'IA

I used **Claude Code** (Anthropic's CLI assistant) as a pair-programming tool, working step by step in the order of the
brief: models and seed → auth → reports and decisions → statistics → Angular UI → README.

**How AI made development faster, and why everything is reviewed.** AI removes most of the typing: a first version of a
model, a route with its validation, a test file or an Angular page appears in a few minutes, and repetitive work (French
and English texts, styles, test fixtures, renaming across many files) takes seconds instead of hours. That time went back
into the parts that need thinking: the decision rules, who may do what, the 2-per-24-hour cap of the campaigns. But speed
moves the risk to the review. AI code looks correct and is sometimes wrong, so nothing was kept until it had been run, and
this project has real examples: a model that was never registered made the report page crash while the tests passed, and
the first version of the minimum loading delay froze every request. Each was found by running the application, reading
the error and writing a test, not by trusting the answer. The working rules were therefore: small steps, each one explained; tests for the rules that matter
(permissions, mandatory reason, quiet hours, the cap); a manual check in the browser and from a clean clone; extra care on
security code (roles, validation, password hashing); and every ambiguous choice written down
so it can be explained and defended. AI is a fast pair-programming partner, not the author: the person who submits the
work decides, verifies and remains responsible for every line.

## Sources

- Express, Mongoose, zod, Jest, Supertest, mongodb-memory-server, Angular: official documentation.
