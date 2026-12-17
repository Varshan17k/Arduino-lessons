# Arduino Academy

A full-stack learning platform for electronics, Arduino, embedded systems and the Internet of Things.

The platform includes a landing page, authentication, a student dashboard, a 7-level curriculum, quizzes, a visual circuit laboratory, an interactive breadboard trainer, an Arduino code editor, a challenge arena, a component knowledge base, a troubleshooting centre, an AI assistant, a projects library, an admin dashboard, a real backend API, a database with seed data, a leaderboard and a profile page.

## Tech stack

- Frontend: React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide, React Router, Zustand, Monaco Editor, Recharts.
- Backend: Bun, Express 4, TypeScript, SQLite (bun:sqlite). Documented as swappable for PostgreSQL.
- Authentication: JWT (HMAC) plus a session table for logout, argon2id password hashing (Bun.password).
- Realtime: WebSockets on `/ws`.
- Uploads: local files under `server/uploads`, served at `/uploads`.

## Requirements

- Bun 1.4 or newer.
- Node 20 or newer (used by the test runner's types).
- No PostgreSQL, Redis or Docker is required. The default database is a local SQLite file.

## Install

```bash
# from the project root
bun install
```

## Configure

Copy the example environment file and edit it:

```bash
cp server/.env.example server/.env   # if present
```

Environment variables (all optional except JWT_SECRET in production):

| Variable | Meaning | Default |
|---|---|---|
| `PORT` | Backend port | `3001` |
| `HOST` | Backend host | `127.0.0.1` |
| `NODE_ENV` | `development` or `production` | `development` |
| `DATABASE_PATH` | SQLite file path | `server/data/app.db` |
| `JWT_SECRET` | Secret for JWT signing | a dev default (change in production) |
| `LLM_API_KEY` | Optional OpenAI-compatible LLM key | unset (offline mode) |
| `LLM_BASE_URL` | Base URL for the LLM provider | `https://api.openai.com/v1` |
| `LLM_MODEL` | Model name | `gpt-4o-mini` |
| `LLM_TIMEOUT_MS` | LLM request timeout | `20000` |
| `CORS_ORIGIN` | Allowed origin(s), comma separated | `*` |
| `RATE_LIMIT_PER_MIN` | Requests per minute per IP | `300` |
| `GOOGLE_CLIENT_ID` | Google OAuth client id | unset |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | unset |

Frontend (Vite) variables, set in `web/.env`:

| Variable | Meaning |
|---|---|
| `VITE_API_BASE` | API base URL (default uses the Vite proxy) |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client id for the login button |

## Run in development

```bash
# terminal 1
bun run dev:server

# terminal 2
bun run dev:web
```

Then open `http://127.0.0.1:5173`. The Vite dev server proxies `/api`, `/uploads` and `/ws` to the backend on port 3001.

## Seed the database

The seed runs automatically the first time the server starts. To re-seed manually:

```bash
bun run seed
```

The seed is idempotent. Re-running it updates the existing records.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@arduino.academy` | `Admin1234!` |
| Instructor | `instructor@arduino.academy` | `Teach1234!` |
| Student | `student@arduino.academy` | `Learn1234!` |

## Build for production

```bash
bun run build          # builds the frontend into web/dist
bun run start          # starts the backend, which serves web/dist
```

In production, set `NODE_ENV=production`, `JWT_SECRET` and (optionally) `LLM_API_KEY`.

## Tests

```bash
bun run test
```

The integration test suite uses a temporary SQLite database, seeds it, starts the server on port 3999 and runs 29 tests covering authentication, progress, quizzes, circuits, challenges, AI, troubleshooting and admin authorization. Run with a longer timeout if your machine is slow:

```bash
bun test server/tests --timeout 60000
```

## Limitations (honest)

- The circuit simulator supports LED, resistor, push-button, buzzer and digital-pin circuits only. It does not simulate sensors, motors, displays, timing or code.
- The Code Lab does not compile or flash firmware. Download the `.ino` file and use the Arduino IDE or `arduino-cli`.
- The AI assistant answers from the platform knowledge base, and from an optional LLM if `LLM_API_KEY` is set. It cannot test hardware and does not replace a datasheet.
- Email delivery is not configured. Verification and password-reset links are returned in the API response and shown on screen.
- The default database is SQLite. The schema and queries are written so they can be moved to PostgreSQL, but that migration is not implemented.
- Redis is not used. Rate limiting is in-memory and per process.

## API reference

See `docs/API.md`.
