# AGENTS.md

Orients AI agents (and humans) to the **proofdesk** monorepo.

## What is proofdesk?

Hackathon entry (Future AGI Hacks, submit by 7 Jan 2027 11:59 PM IST): a
**frontline support agent that verifies user reports against the real product
before responding**. Verification harnesses (webapp reproduction via
Playwright, code-scan) run first; the agent answers only from observed
evidence; unresolved cases hand off to a human with a structured evidence pack.

**Skeleton status:** auth + ticket intake + agent chat over SSE with a
scripted verification-plan agent (no model calls yet). Future AGI platform
integration is phase 2 — see "Future AGI stack" below.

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
  guard) + **scripted placeholder agent** (echoes the report, walks a canned
  verification plan). Phase 2 replaces the scripted body with harnesses + a
  real model; the wire contract stays.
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
| 3022–3029 | reserved | phase-2: TrajectDB, harness targets |

**Never use 3010–3013** — crowdpilot (sibling hackathon project) owns that block.

## Env contract

Root `.env.example` is the keys contract. `BACKEND_PORT`, `FRONTEND_ORIGIN`
now; phase 2 adds `OPENAI_API_KEY`, `FI_API_KEY`, `FI_SECRET_KEY`,
`TRAJECTDB_URL`.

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

## Future AGI stack (phase 2 — TODO)

- **Omega** (`@future-agi/omega-*`, Node ≥22.18): the agent framework for the
  real verification agent. Replaces the scripted body in `features/agent`.
- **TraceAI** (`fi-instrumentation-otel` + framework instrumentors): OTel
  tracing of every harness/model call; evidence pack links traces.
- **Agent Learning Kit** (`agent-learning-kit`): groundedness /
  hallucination evals gating the drafted reply before send. Run in a SEPARATE
  venv (ALK + the retired `ai-evaluation` package share the `fi/` namespace).
- **TrajectDB**: trajectory store — verification runs recorded, queried via
  ATQL, the handoff evidence pack reads from it.
- Free-tier caution: $20 one-time credits; prefer keyless local evals + own
  model keys; pin exact package versions (Omega moves fast — check installed
  version, ignore pre-Dec-2026 tutorials).
