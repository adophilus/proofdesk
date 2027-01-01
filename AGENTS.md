# AGENTS.md

Orients AI agents (and humans) to the **proofdesk** monorepo.

## What is proofdesk?

Hackathon entry (Future AGI Hacks, submit by 7 Jan 2027 11:59 PM IST): a
**frontline support agent that verifies user reports against the real product
before responding**. Verification harnesses (webapp reproduction via
Playwright, code-scan) run first; the agent answers only from observed
evidence; unresolved cases hand off to a human with a structured evidence pack.

**Status:** auth + ticket intake + REAL Omega agent chat over SSE (GLM via
Z.ai coding plan), traces mirrored into local TrajectDB. Harnesses (Playwright
repro + code-scan) are phase 2b — `triage_report` is a stub until then; ALK
eval gate is phase 2c.

## Repo layout

Plain git checkout (no bare/worktree split). Root `.env` is the ONLY env file
(see `.env.example`); apps never keep their own (`.envrc` dotenvs it via
direnv). pnpm@11 workspace + Nx; Biome for lint/format (tabs, double quotes).

| Path | What it is |
| --- | --- |
| `apps/backend` | Effect-TS `HttpApiBuilder` feature modules + Kysely SQLite, port 3020 |
| `apps/webapp` | Vite + React 19 + Tailwind v4 + shadcn (radix-nova), port 3021, direct calls + CORS (no vite proxy) |
| `packages/api` | typed Effect `HttpApi` contract — System, Auth, AuthMe, Tickets, Agent groups |
| `packages/api-client` | typed client + `AgentStream` (SSE EventSource wrapper); webapp still uses its hand-typed stand-in `src/lib/apiClient.ts` (same surface) |

### Backend features (route → service → repository pattern)

- `auth` — cookie-session auth (register/login/logout handleRaw for Set-Cookie;
  `/api/auth/me` typed + middleware-protected). Cookie: `proofdesk_session`.
- `tickets` — support ticket intake, first REAL feature in the pattern (typed handles).
- `agent` — SSE chat machinery (sessions/subs/buffer replay, 409 concurrency
  guard) + the real **Omega agent** (`@future-agi/omega-core` `runAgent`):
  GLM via a hand-built `ChatCompletionsCompatibleProvider` on the Z.ai
  coding-plan endpoint (Omega's builtin `zai:` route pins the pay-as-you-go
  URL, which rejects coding-plan keys). One stub tool `triage_report`
  (phase 2b replaces its body with the real harness pipeline). Session
  transcripts are carried per session (`history`); the `done` SSE event now
  carries `{ traceId }` (additive) for TrajectDB lookups.
- `system` — `GET /health` (the template feature).
- `database` — Kysely + better-sqlite3 (WAL); migrations run in-process at boot
  from `src/features/database/migrations`.

## Stack startup — process-compose, NEVER TUI mode

```bash
cp .env.example .env            # first run only
process-compose up --tui=false --port 8081
process-compose --port 8081 list / logs / down    # manage
```

- The flag `--tui=false` is REQUIRED in non-interactive shells (TUI hangs).
- If ports are orphaned after a restart: `fuser -k 3020/tcp 3021/tcp` first.

## Ports — dev block 3020–3029 (claimed)

Convention: first port = main API; webapp = second, hardcoded in the webapp
`dev` script; the whole block shifts by 10 on collision — never split.

| Port | Service | Notes |
| --- | --- | --- |
| 3020 | API | `PORT` env, default in `features/config` |
| 3021 | webapp | hardcoded in `apps/webapp/package.json` dev script |
| 4318 | TrajectDB | OTLP ingest + HTTP query API (`POST /api/v1/query`), podman container, loopback only |
| 3022–3029 | reserved | phase-2b: fixture-demo product + harness targets |

### TrajectDB (podman)

No darwin-amd64 release exists (brew bottle is arm64-only, this Mac is
Intel), so the server runs in podman from the linux-amd64 image:

```bash
podman run -d --name trajectdb -p 127.0.0.1:4318:4318 -v trajectdb_data:/data \
  docker.io/futureagi/trajectdb:latest serve --data /data --bind 0.0.0.0:4318 --allow-insecure-bind
```

- process-compose manages it via `podman start -a trajectdb` (data persists
  in the `trajectdb_data` volume; `podman rm -f trajectdb` keeps the volume).
- Validate: `curl http://127.0.0.1:4318/readyz` → `{"status":"ready",...}`.
- Query: `POST /api/v1/query {"query":"SELECT name, trace_id FROM spans ..."}`
  (columns/rows JSON). Ingest is standard OTLP/HTTP: `POST /v1/traces`.

**Never use 3010–3013** — crowdpilot (sibling hackathon project) owns that block.

## Env contract

Root `.env.example` is the keys contract. `BACKEND_PORT`, `FRONTEND_ORIGIN`,
`ZAI_API_KEY` + `ZAI_BASE_URL` (Z.ai coding plan — the model), and
`TRAJECTDB_URL` (omega trace mirror target). `FI_API_KEY`/`FI_SECRET_KEY`
stay optional until we call Future AGI cloud (local ALK evals are keyless).

## Conventions & gotchas (learned the hard way in the source stack)

- **Layer.provide flows backward** in a pipe: a layer must be provided BEFORE
  what feeds it (middleware before AuthService; NodeServerLive last). Runtime
  graph closure is asserted by the terminal
  `as unknown as Layer.Layer<never, never>` cast in `bootstrap.ts` — required
  because handleRaw groups defer their ToService requirement at the type level.
  Keep that cast and the comments around it.
- **Cookie/origin trap**: webapp must call `http://localhost:3020` (NOT
  127.0.0.1) so the origin matches the SameSite=Lax cookie and the CORS
  allowlist (`FRONTEND_ORIGIN=http://localhost:3021`).
- **handleRaw vs handle**: raw = byte-exact bodies, Set-Cookie, SSE; typed =
  schema-encoded. New features default to typed `handle` + errors from
  `common/errors.ts`.
- **Effect pins are exact** (effect 3.16.5, @effect/platform 0.82.8,
  @effect/platform-node 0.81.5) and must stay identical across workspace
  packages.
- **Kysely migrations run at boot** (`SqliteKyselyClientLive` →
  `migrateToLatest` before serving); kysely reports failures via result
  `{error}`, not throw.
- **pnpm-workspace `allowBuilds`** must keep better-sqlite3 + esbuild or
  install fails.
- **Biome**: tabs + double quotes; `ui/**` + `lib/**` overrides relax rules for
  shadcn-generated code — keep the override.
- SQLite timestamps via `sqlNow()` (`YYYY-MM-DD HH:MM:SS`), `Generated<string>`
  for DB-defaulted columns.

## Future AGI stack (wired in phase 2a, extending in 2b/2c)

- **Omega** 1.17.4 (`@future-agi/omega-core`): the real agent in
  `features/agent/agent.ts` — `runAgent` + stream hooks
  (`onModelStreamEvent` → `delta`, `onToolExecutionStarted/Settled` → `tool`)
  mapped onto the SSE wire contract. `RunOutput.traceId` rides the `done`
  event. Node ≥22.18 required (repo pins 22.23.x).
- **TrajectDB**: ingests omega traces via OTLP/HTTP (`POST /v1/traces`). The
  `backend` process exports traces because `OTEL_EXPORTER_OTLP_ENDPOINT` is
  set (omega's default-trace-sink decision point; `TRAJECTDB_URL` is for OUR
  query clients, it is NOT an omega sink env). NOTE: omega `RunOutput.traceId`
  (`trace_…`) differs from the OTel W3C trace id in TrajectDB (`32-hex`) —
  query spans by span name/agent (`proofdesk-frontline-agent.run`) or by time
  window until we persist the OTel id per turn. Look up a turn:
  `POST /api/v1/query {"query":"SELECT ... FROM spans WHERE trace_id = '<id>'"}`.
- **TraceAI npm packages**: NOT needed for the omega→TrajectDB path (the
  built-in sink covers it). Re-evaluate only if we instrument non-omega code
  paths (e.g. harness internals outside the agent loop).
- **Agent Learning Kit** (`agent-learning-kit`): groundedness /
  hallucination evals gating the drafted reply before send (phase 2c). Run in
  a SEPARATE venv (ALK + the retired `ai-evaluation` package share the `fi/`
  namespace) — TS side: keep the `fi/` import out of the backend.
- Free-tier caution: $20 one-time credits; prefer keyless local evals + own
  model keys; pin exact package versions (Omega moves fast — check installed
  version, ignore pre-Dec-2026 tutorials).
