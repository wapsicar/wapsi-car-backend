# Wapsi Car Backend

Production backend for the Wapsi Car multi-vendor vehicle-booking platform. It provides REST APIs and Socket.IO events for users, vendors, drivers, and RBAC-protected administrators, backed by MySQL, Redis, and BullMQ.

## Requirements

- Node.js 20.9 or newer and npm 10+
- MySQL 8+
- Redis 6+
- Object storage (S3-compatible) for horizontally scaled production deployments
- Firebase, SMTP, and an HTTP SMS provider when their delivery channels are enabled

## Local setup

1. Copy `.env.example` to `.env` and replace every secret and connection setting.
2. Install locked dependencies with `npm ci`.
3. Import `database/schema.sql` into an empty MySQL database.
4. Run `npm run seed` for foundational cities, services, vehicle types, permissions, and the super-admin role.
5. Start the API with `npm run dev` and workers separately with `npm run worker:dev`.

Demo accounts are never created by default. For local testing only, set `SEED_DEMO_ACCOUNTS=true`; this option is rejected when `NODE_ENV=production`.

## Commands

- `npm test` — complete Jest suite
- `npm run lint` — ESLint
- `npm run check` — syntax check
- `npm run schema:verify` — import the baseline into a disposable database and verify all 36 tables
- `npm run seed:verify` — run foundational seeders twice in a disposable database to prove idempotency
- `npm run schema:export` — regenerate the baseline from the configured authoritative database
- `npm run routes:audit` — verify every active route module is reachable from an API root
- `npm run smoke` — boot the real stack against configured MySQL/Redis, probe it, and verify graceful shutdown

## Production deployment

Set `NODE_ENV=production`, use distinct random JWT secrets of at least 32 characters, and configure explicit HTTP and Socket.IO CORS origins. Wildcard origins are rejected in production. Use `UPLOAD_DRIVER=s3` for multi-instance deployments; local storage is suitable only for a single persistent host.

Start `server.js` and `src/workers/index.js` as separate processes. [ecosystem.config.js](./ecosystem.config.js) contains a PM2 definition for both. Only one scheduler/worker process should register repeatable jobs; BullMQ safely distributes ordinary queued jobs across any additional workers introduced deliberately.

Expose:

- `GET /api/v1/health` as the liveness probe
- `GET /api/v1/ready` as the readiness probe for MySQL and Redis

Terminate with `SIGTERM`; both processes drain queue/HTTP/socket resources and close Redis and MySQL clients.

Before release, run:

```text
npm ci
npm run schema:verify
npm run seed:verify
npm test
npm run lint
npm run check
```

Never commit `.env`, credentials, generated reports, or uploaded customer documents. Back up MySQL and object storage independently, enable TLS at the reverse proxy and database/Redis layers where supported, restrict database and Redis network access, and ship structured logs to centralized storage.

## API conventions

The API prefix defaults to `/api/v1`. Authentication uses short-lived JWT access tokens and rotating database-backed refresh tokens. Admin endpoints use role permissions; client-supplied ownership identifiers are not trusted for user/vendor scoping. Errors use a stable `error_code`, and every HTTP response includes or echoes `X-Request-Id` for tracing.

OpenAPI documentation is not generated in this repository. The mounted route files under `src/routes` and each module's `routes` directory are the authoritative endpoint definitions.
