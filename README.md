# NotifyHub

A multi-channel notification platform built as **one cohesive NestJS
service**, not five toy CRUD apps stapled together. It exists to
demonstrate how authentication, RBAC, background job processing,
scheduling, observability, and testing fit together in a single
production-shaped backend.

Send a notification over **email, SMS, or push**; it's persisted, queued
onto Redis via BullMQ, retried with backoff on failure, and can be
scheduled for the future — all behind JWT auth and role-based access
control, documented with Swagger, containerized with Docker Compose, and
covered by unit + integration tests running in CI.

[![CI](https://github.com/OWNER/notifyHub/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/notifyHub/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-22.x-339933?logo=node.js&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

---

## Table of contents

- [What's in here](#whats-in-here)
- [Architecture](#architecture)
- [Running the app](#running-the-app)
  - [Option A: Docker (full stack)](#option-a-docker-full-stack)
  - [Option B: Local, no Docker](#option-b-local-no-docker)
- [API documentation](#api-documentation)
- [Demo accounts / seed data](#demo-accounts--seed-data)
- [Screenshots](#screenshots)
- [Testing](#testing)
- [Postman / Bruno collection](#postman--bruno-collection)
- [Observability](#observability)
- [Swapping in real providers](#swapping-in-real-providers)
- [Project structure](#project-structure)
- [CI/CD](#cicd)
- [Environment variables](#environment-variables)

## What's in here

| Concept | Where |
| --- | --- |
| **Authentication** | JWT access + refresh tokens, bcrypt password hashing, refresh-token rotation — [`src/auth`](src/auth) |
| **RBAC** | `@Roles()` decorator + global `RolesGuard`, three roles (admin/manager/user) — [`src/common/guards/roles.guard.ts`](src/common/guards/roles.guard.ts) |
| **PostgreSQL** | TypeORM entities, migrations-ready — [`src/database`](src/database), [`src/users/entities`](src/users/entities), [`src/notifications/entities`](src/notifications/entities) |
| **Redis** | BullMQ job store + health check target — [`src/health/redis.health.ts`](src/health/redis.health.ts) |
| **BullMQ** | Three queues (email/sms/push), retry + exponential backoff — [`src/notifications/processors`](src/notifications/processors) |
| **Scheduler** | Cron sweep for future-dated notifications — [`src/scheduler`](src/scheduler) |
| **Email** | SMTP via nodemailer (Mailhog locally) — [`src/email`](src/email) |
| **SMS** | Provider-interface pattern, mock ships by default — [`src/sms`](src/sms) |
| **Push notifications** | Same provider-interface pattern — [`src/push`](src/push) |
| **Swagger** | Full OpenAPI docs at `/api/docs` — [`src/main.ts`](src/main.ts) |
| **Docker** | Multi-stage `Dockerfile` + `docker-compose.yml` — one-command setup |
| **Unit tests** | Services and guards, mocked dependencies — `**/*.spec.ts` |
| **Integration tests** | Full HTTP + real Postgres/Redis/Mailhog — [`test/`](test) |
| **Logging** | Structured JSON via `nestjs-pino`, request ids, redacted secrets — [`src/logger`](src/logger) |
| **Metrics** | Prometheus histograms/counters at `/metrics` — [`src/metrics`](src/metrics) |
| **GitHub Actions** | Lint, build, unit tests, e2e tests, Docker build — [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |

Also included: global exception filter with a consistent error shape, a
response envelope interceptor, rate limiting (`@nestjs/throttler`),
`helmet` + `compression`, and a seed script for demo data.

## Architecture

See [`docs/architecture.md`](docs/architecture.md) for the full diagram
and design rationale. Short version:

```mermaid
flowchart LR
    Client --> Guard["JwtAuthGuard + RolesGuard"] --> Ctrl["Controllers"]
    Ctrl --> NotifSvc["NotificationsService"] --> PG[("PostgreSQL")]
    NotifSvc --> Queues["BullMQ queues"] --> Redis[("Redis")]
    Queues --> Procs["Email / SMS / Push processors"]
    Procs --> Mail[("SMTP / Mailhog")]
    Scheduler["Cron scheduler"] --> NotifSvc
    Ctrl -.-> Metrics["/metrics"]
```

## Running the app

There are two ways to run NotifyHub, and both are first-class: the full
Docker stack (real Postgres/Redis/Mailhog), or a Docker-free local mode
that swaps each of those for a zero-setup local equivalent. Pick whichever
fits — nothing else in the app changes between them.

### Option A: Docker (full stack)

Requires Docker and Docker Compose.

```bash
docker compose up -d --build
```

This starts Postgres, Redis, Mailhog, and the API. Tables are created
automatically (`DB_SYNCHRONIZE=true` in the compose file), so nothing else
is required. Then:

```bash
# optional: seed demo users + sample notifications
docker compose exec app npm run seed:prod
```

| Service | URL |
| --- | --- |
| API | http://localhost:3000/api |
| Swagger docs | http://localhost:3000/api/docs |
| Health check | http://localhost:3000/health |
| Prometheus metrics | http://localhost:3000/metrics |
| Mailhog (catches outgoing email) | http://localhost:8025 |

Stop everything with `docker compose down` (add `-v` to also drop the
Postgres/Redis volumes).

### Option B: Local, no Docker

No Postgres, Redis, or Docker required — three independent `.env` toggles
swap each infrastructure dependency for a zero-setup local equivalent:

| Toggle | Default (Docker path) | No-Docker value | What it does |
| --- | --- | --- | --- |
| `DB_DRIVER` | `postgres` | `sqlite` | Stores data in a local `./data/notifyhub.sqlite` file (path configurable via `DB_SQLITE_PATH`) instead of Postgres. Schema is auto-created (`DB_SYNCHRONIZE=true`), no migrations needed. |
| `QUEUE_DRIVER` | `bullmq` | `memory` | Dispatches notification jobs in-process instead of via BullMQ/Redis. No retries/backoff/persistence, but the same PENDING → QUEUED → SENT/FAILED status flow. `/health` skips the Redis check in this mode. |
| `MAIL_TRANSPORT` | `smtp` | `log` | Logs the email subject/body to the console (via the app's structured logger) instead of sending it over SMTP — no Mailhog needed. |

```bash
npm install
cp .env.example .env
```

Then edit `.env` and set:

```bash
DB_DRIVER=sqlite
QUEUE_DRIVER=memory
MAIL_TRANSPORT=log
```

```bash
npm run start:dev
```

The API, Swagger UI, and health check come up at the same URLs as the
Docker path (see the table above). Everything else — JWT auth, RBAC,
SMS/push mocks, metrics — behaves identically; only where data/jobs/email
land is different. The three toggles are independent, so you can mix them
(e.g. `DB_DRIVER=sqlite` with a real local Redis) if that's useful.

`./data/notifyhub.sqlite` is gitignored — delete it any time to reset to a
clean database.

## API documentation

Interactive Swagger UI is served at **`/api/docs`** once the app is
running, generated directly from the controllers/DTOs (no hand-maintained
spec to go stale). Every endpoint is documented with request/response
shapes, and you can authenticate in the UI itself (`Authorize` button)
using an access token from `POST /api/auth/login`.

## Demo accounts / seed data

`npm run seed` (local) or `docker compose exec app npm run seed:prod`
(Docker) creates:

| Role | Email | Password |
| --- | --- | --- |
| admin | `admin@notifyhub.dev` | `Admin123!` |
| manager | `manager@notifyhub.dev` | `Manager123!` |
| user | `user@notifyhub.dev` | `User123!` |

...plus three sample notifications (one per channel) for the seeded user.

## Screenshots

| Swagger API docs | Mailhog (received email) |
| --- | --- |
| ![Swagger UI](docs/screenshots/swagger.png) | ![Mailhog inbox](docs/screenshots/mailhog.png) |

## Testing

```bash
npm test                # unit tests (mocked dependencies, no external services)
npm run test:cov        # unit tests with coverage

npm run test:e2e:up     # start disposable Postgres/Redis/Mailhog for e2e tests
npm run test:e2e        # integration tests: real HTTP -> real Postgres/Redis/Mailhog
npm run test:e2e:down   # tear down the e2e stack

npm run test:e2e:full   # all three of the above in sequence
```

The e2e suite exercises the whole stack for real: it registers a user
over HTTP, queues an email notification, waits for the BullMQ worker to
process it, and asserts the message actually arrived in Mailhog — not
just that the API returned 201.

## Postman / Bruno collection

A ready-to-import Postman collection (works in Bruno too) lives in
[`postman/`](postman): `NotifyHub.postman_collection.json` +
`NotifyHub.postman_environment.json`. It chains requests automatically —
logging in stores the access/refresh token as collection variables for
subsequent requests.

## Observability

- **Structured logs**: every request gets a `pino` JSON log line with a
  request id (`x-request-id` echoed or generated), method, path, status,
  and latency; `/health` and `/metrics` are excluded from access logs to
  cut noise.
- **Metrics**: `GET /metrics` exposes default Node.js process metrics plus
  `http_request_duration_seconds` (histogram, labeled by method/route/status)
  and `notifications_sent_total` / `notifications_failed_total` (counters,
  labeled by channel).
- **Health**: `GET /health` runs Terminus checks against Postgres and
  Redis, so a 200 means "dependencies are actually reachable," not just
  "the process is alive."

## Swapping in real providers

Everything ships with safe, offline-friendly defaults so `docker compose
up` works with zero API keys. Each is a one-env-var swap away from a real
provider:

- **Email**: already real SMTP (nodemailer) — point `MAIL_HOST`/`MAIL_PORT`/
  `MAIL_USER`/`MAIL_PASSWORD` at SendGrid, SES, Postmark, etc. No code
  changes needed.
- **SMS**: set `SMS_PROVIDER=twilio`, add Twilio credentials to `.env`,
  and implement `SmsProvider` (see [`src/sms/sms-provider.interface.ts`](src/sms/sms-provider.interface.ts))
  with the Twilio SDK, then swap `useClass: MockSmsProvider` for your new
  class in [`src/sms/sms.module.ts`](src/sms/sms.module.ts).
- **Push**: same pattern via `PushProvider` in
  [`src/push/push-provider.interface.ts`](src/push/push-provider.interface.ts)
  and Firebase Admin SDK.

## Project structure

```
src/
├── auth/              JWT strategies, login/register/refresh, guards
├── users/             User entity, CRUD, role assignment
├── notifications/     Notification entity, BullMQ producer + processors
├── email/ sms/ push/  One delivery channel each, behind a provider interface
├── scheduler/         Cron sweep for future-dated notifications
├── health/            Terminus checks (Postgres, Redis)
├── metrics/           Prometheus registry + providers
├── logger/            nestjs-pino configuration
├── database/          TypeORM config, seed script, migrations
└── common/            Guards, decorators, filters, interceptors, enums
test/                  e2e/integration tests + shared test-app bootstrap
docs/                  Architecture diagram, screenshots
postman/               Postman/Bruno collection + environment
```

## CI/CD

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push
and PR to `main`:

1. **Lint, build, unit tests** — ESLint, `nest build`, Jest with coverage.
2. **Integration tests** — spins up Postgres/Redis/Mailhog as GitHub
   Actions service containers and runs the full e2e suite against them.
3. **Docker build** — verifies the production image actually builds.

## Environment variables

See [`.env.example`](.env.example) for the full list with defaults; every
value has a sane default for local Docker use. Key ones:

| Variable | Purpose |
| --- | --- |
| `DB_DRIVER` | `postgres` (default) or `sqlite` — see [Option B: Local, no Docker](#option-b-local-no-docker) |
| `DB_*` | PostgreSQL connection (ignored when `DB_DRIVER=sqlite`) |
| `DB_SQLITE_PATH` | SQLite file path, only used when `DB_DRIVER=sqlite` |
| `QUEUE_DRIVER` | `bullmq` (default) or `memory` — in-process job dispatch, no Redis needed |
| `REDIS_*` | Redis connection (BullMQ + health checks; ignored when `QUEUE_DRIVER=memory`) |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | **Change these before deploying anywhere real** |
| `MAIL_TRANSPORT` | `smtp` (default) or `log` — logs emails instead of sending them |
| `MAIL_*` | SMTP connection (Mailhog locally; ignored when `MAIL_TRANSPORT=log`) |
| `SMS_PROVIDER` / `PUSH_PROVIDER` | `mock` (default) or your real provider |
| `THROTTLE_TTL` / `THROTTLE_LIMIT` | Rate limiting window/requests |

## License

MIT — see [LICENSE](LICENSE).
