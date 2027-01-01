# proofdesk

**A frontline support agent that verifies user reports against the real product
before responding.** Future AGI Hacks entry (submit by 7 Jan 2027, 11:59 PM IST).

Support bots hallucinate answers. ProofDesk treats a user report as a claim to
verify, not a prompt to improvise over: it runs verification harnesses
(webapp reproduction, code-scan) against the actual product, answers only from
what it observed, and hands a human a structured evidence pack when escalation
is the honest move.

## Status: skeleton

Working plumbing — auth, ticket intake, agent chat over SSE with a scripted
verification-plan agent (no model calls yet). Future AGI platform integration
(Omega, TraceAI, evals, TrajectDB) is phase 2. See [AGENTS.md](./AGENTS.md)
for the full map, conventions, and port table.

## Stack

- pnpm@11 + Nx monorepo
- `apps/backend` — Effect-TS HttpApiBuilder feature modules, Kysely + SQLite (port 3020)
- `apps/webapp` — Vite + React 19 + Tailwind v4 + shadcn (port 3021)
- `packages/api` — typed Effect HttpApi contract (System / Auth / Tickets / Agent)
- `packages/api-client` — typed client + SSE stream wrapper

## Run

```bash
cp .env.example .env
process-compose up --tui=false --port 8081     # webapp + backend
# webapp: http://localhost:3021 · API: http://localhost:3020/health
```
