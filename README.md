# Athlete Tournament System

A full-stack web app for running Taekwondo tournaments end to end: registering athletes and clubs, weighing in, generating seeded single-elimination brackets, recording results, and keeping season rankings up to date.

> **Status:** archived. This project is no longer in active use or maintained. The code is kept as a portfolio piece and still runs locally (see below).

![CI](../../actions/workflows/ci.yml/badge.svg)

![Seeded 16-athlete bracket: byes go to the top seeds and walk over automatically](docs/screenshots/bracket.png)

## Features

- **Seeded brackets.** Brackets follow the official seeding sheets (an 8-slot draw goes 1, 8, 5, 4, 3, 6, 7, 2), byes go to the top seeds and walk over automatically, and the results tree is built in a few batched inserts per division.
- **Tournament day workflow.** Weigh-ins with actual weights, moving an athlete who misses weight into another division, setting match winners, finalizing a bracket and archiving a finished tournament.
- **Rankings.** Points for match wins and podium places, kept both overall and per weight category. An athlete entered in two divisions earns points in the right one.
- **Excel in and out.** Bulk-import athletes from `.xlsx`/`.xls`, with a preview that flags problems row by row and works out each athlete's age group and weight category. Export every bracket to a printable Excel workbook built from a template.
- **Roles and approvals.** **Staff** run tournaments. **Coaches** register new athletes for their club and request tournament entries. Staff approve or reject both from a notifications panel.

## Screenshots

| Tournament overview | Weigh-in and entries |
|---|---|
| ![Tournament page with its 99 division brackets](docs/screenshots/tournament.png) | ![Participants tab with weigh-in status and next fight](docs/screenshots/participants.png) |
| **Rankings** | **Athletes** |
| ![Rankings table, one row per athlete per division](docs/screenshots/rankings.png) | ![Athlete directory](docs/screenshots/athletes.png) |

<sub>The screenshots show a real 584-entry tournament with every athlete's name replaced by a made-up one.</sub>

## Tech stack

| Layer    | Tech |
|----------|------|
| Frontend | React 19, React Router 7, Bootstrap 5, Axios |
| Backend  | Node.js, Express 5 (ES modules) |
| Database | PostgreSQL on Supabase |
| Auth     | JWT in an HttpOnly cookie, bcrypt password hashes, role-based route guards |
| Files    | ExcelJS (bracket export), SheetJS (import), Multer (uploads) |
| Testing  | `node:test` (server), Jest and React Testing Library (client), GitHub Actions CI |

## Architecture

```
React SPA  ──HTTP (cookie auth)──▶  Express API  ──supabase-js──▶  Postgres (Supabase)
 client/                            server/
   pages/       route screens         routes/       URL → controller, role guards
   components/  BracketView, cards    controllers/  request/response handling
   context/     AuthContext           models/       queries and domain logic
   services/    api.js (Axios)        utils/        bracket math, Excel import/export
```

The browser only talks to the Express API, never to Supabase directly, so the database key stays on the server. Other security measures:

- CORS is locked to configured origins in production.
- Login attempts are rate-limited.
- Uploads are limited by file type and size.
- Unexpected server errors return a generic message.

## Running locally

**Prerequisites:** Node.js 22+ and a free [Supabase](https://supabase.com) project.

1. **Database.** In the Supabase SQL editor, run `supabase/schema.sql`, then `supabase/migration_multiweight.sql`.

2. **Server**
   ```bash
   cd server
   cp .env.example .env        # fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and a long random JWT_SECRET
   npm install
   npm run seed:staff -- admin "choose-a-password" staff   # create your first login
   npm run dev                 # API on http://localhost:5000
   ```

3. **Client**
   ```bash
   cd client
   npm install
   npm start                   # app on http://localhost:3000, proxies /api to :5000
   ```

## Tests

```bash
cd server && npm test                       # bracket seeding and import parsing
cd client && npm test -- --watchAll=false   # hooks
```

## Production configuration

The server is set up for production use: CORS restricted to configured origins, rate limiting, and cross-site cookie support. The settings are documented in `server/.env.example` and `client/.env.production.example`.

## License

[MIT](LICENSE)
