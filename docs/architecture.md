# Architecture

NotifyHub is one NestJS application composed of focused modules rather than
a pile of unrelated CRUD endpoints. The through-line is a single domain —
"deliver a notification over the right channel, reliably" — used as an
excuse to exercise most of what a production NestJS backend needs.

## Request/data flow

```mermaid
flowchart LR
    Client["Client / Postman / Swagger UI"]

    subgraph API["NestJS HTTP layer"]
        Guard["JwtAuthGuard + RolesGuard\n(RBAC via @Roles)"]
        Ctrl["Controllers\nauth / users / notifications"]
        Pipe["ValidationPipe (DTOs)"]
    end

    subgraph Core["Core services"]
        AuthSvc["AuthService\n(JWT access + refresh)"]
        UsersSvc["UsersService"]
        NotifSvc["NotificationsService"]
        Scheduler["SchedulerService\n(@nestjs/schedule cron)"]
    end

    subgraph Data["Data & messaging"]
        PG[("PostgreSQL\nusers / notifications")]
        Redis[("Redis")]
        Queues["BullMQ queues\nemail / sms / push"]
    end

    subgraph Workers["Async delivery"]
        EmailProc["EmailProcessor"] --> EmailSvc["EmailService (SMTP)"]
        SmsProc["SmsProcessor"] --> SmsSvc["SmsService (mock/Twilio)"]
        PushProc["PushProcessor"] --> PushSvc["PushService (mock/FCM)"]
    end

    Mail[("Mailhog / real SMTP")]
    SmsGw[("SMS gateway")]
    PushGw[("Push gateway")]

    Client -->|Bearer JWT| Guard --> Pipe --> Ctrl
    Ctrl --> AuthSvc --> PG
    Ctrl --> UsersSvc --> PG
    Ctrl --> NotifSvc --> PG
    NotifSvc --> Queues
    Scheduler -->|sweeps due scheduled rows| NotifSvc
    Queues --> Redis
    Queues --> EmailProc & SmsProc & PushProc
    EmailSvc --> Mail
    SmsSvc --> SmsGw
    PushSvc --> PushGw

    Ctrl -.->|metrics| Prom["/metrics (Prometheus)"]
    Ctrl -.->|structured logs| Pino["pino JSON logs"]
```

## Why it's shaped this way

- **Auth is a guard, not a controller check.** `JwtAuthGuard` is registered
  globally via `APP_GUARD`; routes opt *out* with `@Public()` rather than
  every controller opting in. RBAC is a second global guard (`RolesGuard`)
  reading `@Roles(...)` metadata, so authorization logic never leaks into
  business logic.
- **Notifications are decoupled from delivery.** `NotificationsService`
  only ever does two things: persist a `Notification` row and push a job
  id onto a BullMQ queue. It has no idea how email/SMS/push actually get
  sent — that's `EmailService`/`SmsService`/`PushService`, each hidden
  behind an interface so a mock provider (used in dev/CI) and a real one
  (Twilio, Firebase, SES) are interchangeable via one `SMS_PROVIDER` /
  `PUSH_PROVIDER` env var.
- **Delivery is a queue, not a request-response call.** The HTTP request
  returns as soon as a job is queued (`status: queued`); a BullMQ
  `WorkerHost` processor picks it up, attempts delivery with retry +
  exponential backoff, and updates the row to `sent` or `failed`. This is
  what makes "email is down for five minutes" a non-event instead of a
  cascade of 500s.
- **Scheduling reuses the same pipeline.** `scheduledFor` in the future
  just skips the immediate enqueue; a `@Cron` job sweeps due-but-unqueued
  rows every minute and pushes them onto the same queues — no separate
  code path for "send later."
- **Observability is cross-cutting, not per-endpoint.** `MetricsInterceptor`
  times every HTTP request into a Prometheus histogram; BullMQ processors
  increment sent/failed counters by channel; `nestjs-pino` gives every
  request a request id and structured JSON logs. `/health` (Terminus)
  checks Postgres and Redis so an orchestrator can tell "up" from "actually
  working."

## Module map

| Module | Responsibility |
| --- | --- |
| `auth` | Register/login/refresh/logout, JWT strategies, refresh-token rotation |
| `users` | User CRUD, password hashing, role assignment |
| `notifications` | Notification entity, BullMQ producer + processors |
| `email` / `sms` / `push` | One delivery channel each, behind a provider interface |
| `scheduler` | Cron sweep for due scheduled notifications |
| `health` | Liveness/readiness checks (Postgres, Redis) |
| `metrics` | Prometheus registry + HTTP timing interceptor |
| `logger` | Structured request logging (nestjs-pino) |
| `common` | Guards, decorators, filters, interceptors shared across modules |
