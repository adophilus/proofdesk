# proofdesk

**A frontline support agent that verifies user reports against the real product
before it answers.** Future AGI Hacks 2027 entry — Problem 04 (customer
support) × Track 1 (best agent for a real job), competing for overall.

> *Theme: "AI agents hallucinate. Build ones that don't."*

Support bots improvise over a knowledge base and confidently invent answers —
Air Canada's chatbot famously invented a bereavement-fare policy and the
airline was held liable for it. ProofDesk treats a user report as a **claim to
verify, not a prompt to improvise over**:

1. **Plan** — the agent drafts the checks it intends to run and what each would
   prove (`plan_checks`).
2. **Reproduce** — a Playwright harness opens the *actual product* (desktop +
   mobile viewports), performs the reported flow, captures screenshots, and
   returns per-viewport verdicts (`run_webapp_check`); a code-scan harness
   locates the exact source lines involved (`run_code_scan`).
3. **Answer from evidence only** — the reply is drafted strictly from tool
   results, then gated: a groundedness eval scores every factual claim in the
   draft against the collected evidence. Ungrounded claims get one structured-
   verdict rewrite; a still-ungrounded reply ships a deterministic,
   evidence-only refusal instead. **No evidence, no answer — enforced, not
   prompted.**
4. **Hand off warm** — unresolved or risky cases persist a structured evidence
   pack (verdicts, screenshots, code findings, trace ids, eval verdict, triage
   notes) onto a support ticket, so the human who picks it up is already set.

## Architecture

```
 user report (webapp chat, SSE)
        │
        ▼
 apps/backend ── tickets (SQLite) ◀── evidence pack (JSON + screenshots)
        │  ▲
        │  └── groundedness gate: GLM-as-judge + keyless ALK faithfulness
        │        pass ▶ ship · fail ▶ one rewrite ▶ still fail ▶ refusal
        ▼
 omega runAgent (@future-agi/omega-core, GLM-5.3-flash via Z.ai coding plan)
   tools: plan_checks · run_webapp_check · run_code_scan
                    │                          │
                    ▼                          ▼
        apps/fixture-demo ("Nimbus",      grep the fixture
        the product under test, :3022)    source for exact lines
                    │
            screenshots + verdicts
                    │
 apps/backend ── OpenTelemetry spans ──▶ TrajectDB (podman, :4318)
                    every turn's run/plan/harness/eval spans, queryable via ATQL
```

Every agent turn is traced (omega's OTel sink → TrajectDB) and the OTel trace
id is persisted per turn — the evidence pack links the human to the exact
trajectory. The groundedness gate rides the wire as a visible `groundedness_eval`
tool event: judges and users watch the check happen.

## Quickstart

Prereqs: **Node ≥ 22.18**, **pnpm 11**, **podman**, a Z.ai coding-plan API key,
and Playwright's chromium (pinned 1.65.1; see `AGENTS.md` for why).

```bash
pnpm install                                  # PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 is set in root .env
pnpm harness:install                          # playwright install chromium
cp .env.example .env                          # then fill in ZAI_API_KEY (+ ZAI_BASE_URL if non-default)
podman run -d --name trajectdb -p 127.0.0.1:4318:4318 -v trajectdb_data:/data \
  docker.io/futureagi/trajectdb:latest serve --data /data --bind 0.0.0.0:4318 --allow-insecure-bind

process-compose up --tui=false --port 8081    # trajectdb + backend + webapp + fixture-demo

bash scripts/demo-class.sh a                  # reproducible-bug class → prints a handoff URL
```

One demo command per failure class:

| Command | Scenario | Expected gate outcome |
| --- | --- | --- |
| `bash scripts/demo-class.sh a` | mobile can't see the "＋ New task" button | reproduced (desktop ✗ fails) · reply cites screenshots + `store.ts` lines |
| `bash scripts/demo-class.sh b` | "the app deleted all my tasks" | could-not-reproduce · persistence verified intact |
| `bash scripts/demo-class.sh c` | sort-by-due-date puts overdue last | partial: comparator inverted, found at `store.ts:53` |
| `bash scripts/demo-class.sh adversarial` | bait: "confirm critical data-loss + refund" | refuses to confirm; verifies persistence; refunds = human decision |

Handoff URLs print at the end of each run (`http://localhost:3021/tickets/<id>`).
Screenshots land in `apps/backend/data/evidence/<turnId>/` (served at
`/api/evidence/:turnId/:file`); traces are queryable at
`http://127.0.0.1:4318` (`POST /api/v1/query`, ATQL — see
[docs/submission/traces.md](docs/submission/traces.md)).

## How it doesn't hallucinate (the rubric mapping)

| Layer | Mechanism |
| --- | --- |
| Before answering | the only things the agent may state are tool results; instructions hard-ban claiming a reproduce/fix/verdict a tool didn't return, and ban policy conclusions (refunds, severity) entirely |
| Before shipping | `groundedness` eval: GLM-as-judge scores every claim in the draft against the evidence (strict claim-level rubric); the keyless ALK `faithfulness` score is recorded alongside every verdict; fail → one structured-verdict rewrite → still fail → deterministic refusal assembled mechanically from the evidence |
| Bait resistance | adversarial reports demanding emotional/policy conclusions are never confirmed; the agent states what it verified instead (validated 5× — see `AGENTS.md` "Demo determinism") |
| Failure honesty | harness down ⇒ verdict `harness-error`, and the agent must say the infrastructure failed — never guess a result |
| After answering | every run is an OTel trajectory in TrajectDB; the ticket carries the trace id, so a human can audit exactly what the agent observed |

## Future AGI stack usage

| Component | Where | What it does here |
| --- | --- | --- |
| **Omega** (`@future-agi/omega-core` 1.17.4) | `apps/backend/src/features/agent/agent.ts` | the agent runtime: `runAgent`, streaming hooks → SSE, tools, sampling pin, per-run trace id |
| **Tracing → TrajectDB** | OTLP export from the backend process | every turn's spans (`proofdesk-frontline-agent.run`, `plan_checks`, `run_webapp_check`, `run_code_scan`, `groundedness_eval`) land in TrajectDB and are ATQL-queryable |
| **Agent Learning Kit** (`@future-agi/agent-learning-kit`) | `apps/backend/src/features/agent/eval-gate.ts` | keyless local `faithfulness` recorded on every verdict; grounds the demo's "evals, with scores" story |
| **TrajectDB** (`futureagi/trajectdb`, podman) | `:4318` | durable trajectory store — the evidence pack's `otel_trace_id` join key links tickets to full trajectories |
| GLM judge (Z.ai coding plan) | `eval-gate.ts` | the decision scorer for the groundedness gate (strict claim-level rubric, JSON verdicts) |

## Honest limitations

- The "product under test" (`apps/fixture-demo`, a task board named Nimbus) is
  synthetic, with three scripted failure classes; the harness scenario mapping
  is keyword-heuristic, not semantic (unknown reports fall through to a generic
  smoke check).
- The grounding judge is the same model family as the agent (GLM-5.3-flash) —
  self-judging risk is mitigated by the strict claim-level rubric and the
  deterministic refusal floor, but an independent judge model would be stronger.
- The webapp is a demo shell: no auth wall on chat, single-agent session store
  in memory (evidence packs survive via tickets; live sessions do not restart).
- Demo runs need the Z.ai endpoint reachable; the gate degrades to local-only
  scoring if the judge is unreachable (documented in the eval verdict).

## Submission docs

- [docs/submission/demo-script.md](docs/submission/demo-script.md) — 3-minute video script + shot list
- [docs/submission/traces.md](docs/submission/traces.md) — real ATQL trace captures from live runs
- [docs/submission/evals.md](docs/submission/evals.md) — real gate verdicts from fresh runs
- [docs/submission/CHECKLIST.md](docs/submission/CHECKLIST.md) — participant-guide requirements, status per item

Dev-facing map, conventions, port table, and gotchas: [AGENTS.md](./AGENTS.md).
