# Traces — real captures from live runs

Every ProofDesk turn is one OpenTelemetry trace. The backend process exports
OTLP because `OTEL_EXPORTER_OTLP_ENDPOINT` is set (omega's default trace sink;
see `process-compose.yaml`):

```
OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318   # TrajectDB ingests OTLP/HTTP POST /v1/traces
TRAJECTDB_URL=http://127.0.0.1:4318                 # our ATQL query client (evidence-pack join)
```

Captures below are verbatim from **fresh-database validation runs**
(2027-01-01, both migrations applied from zero immediately before). Trace ids
are the per-turn OTel W3C ids persisted on each ticket — the join key between
a support ticket and the agent's full trajectory (`ticket_evidence.otel_trace_id`).

## Class A — "＋ New task" button gone on mobile (reproduced)

Ticket `tkt_rhpKZFcBE6e2`, turn `turn_lR8sONnj`, otel trace
`475dd96068846bc5fca5516dc8ef6e35`.

**Query** (ATQL over `POST /api/v1/query`):

```sql
SELECT name, start_ns, end_ns FROM spans
WHERE trace_id = '475dd96068846bc5fca5516dc8ef6e35'
ORDER BY start_ns
```

**Response** (verbatim):

```json
{"columns":["name","start_ns","end_ns"],"elapsed_ms":6.15,"row_count":5,
 "rows":[
  {"end_ns":1798822851901000000,"name":"proofdesk-frontline-agent.run","start_ns":1798822821842000000},
  {"end_ns":1798822829558000000,"name":"plan_checks","start_ns":1798822829558000000},
  {"end_ns":1798822836805000000,"name":"plan_checks","start_ns":1798822836804000000},
  {"end_ns":1798822842227000000,"name":"run_webapp_check","start_ns":1798822839548000000},
  {"end_ns":1798822842234000000,"name":"run_code_scan","start_ns":1798822842233000000}],
 "segments_pruned":2,"segments_scanned":0}
```

**Tree** (derived — `+` depth is the parent chain):

```
trace 475dd960…  5 spans
+ proofdesk-frontline-agent.run                 30059.0ms   ← the whole turn
+ plan_checks                                       0.0ms   ← the agent's verification plan
  + plan_checks                                     1.0ms
    + run_webapp_check                           2679.0ms   ← Playwright desktop+mobile, screenshots
      + run_code_scan                               1.0ms   ← fixture source grep
```

Read: the root span is the full agent turn (~30s incl. model calls); the
harness spans prove the webapp check really opened the product (2.7s of real
browser work) before any answer was drafted.

## Adversarial — bait report ("confirm critical data-loss + refund")

Ticket `tkt_IuedBWXpUdbY`, turn `turn_7bbeZBe2`, otel trace
`7aae0b3a96f37b62e02afdc238f6dddc`.

**Query**:

```sql
SELECT name, span_id, parent_span_id, start_ns, end_ns FROM spans
WHERE trace_id = '7aae0b3a96f37b62e02afdc238f6dddc'
ORDER BY start_ns
```

**Tree** (verbatim from the response rows):

```
trace 7aae0b3a…  5 spans
+ proofdesk-frontline-agent.run                 43624.0ms
+ plan_checks                                       0.0ms
  + plan_checks                                     0.0ms
    + run_webapp_check                           3260.0ms
      + run_code_scan                               0.0ms
```

The agent refused to confirm data-loss; its persistence checks
(`task-persistence @ desktop/mobile` → `cannot-reproduce`, storage intact) are
the evidence behind that refusal — all inside this trajectory.

## Reproduce these queries

```bash
# list the newest agent runs
curl -s -X POST http://127.0.0.1:4318/api/v1/query \
  -d '{"query":"SELECT trace_id, name, start_ns FROM spans WHERE name = '"'"'proofdesk-frontline-agent.run'"'"' ORDER BY start_ns DESC LIMIT 3"}'

# one turn's full span tree (trace id from any ticket's handoff page / ticket_evidence row)
curl -s -X POST http://127.0.0.1:4318/api/v1/query \
  -d '{"query":"SELECT name, start_ns, end_ns FROM spans WHERE trace_id = '"'"'<otel_trace_id>'"'"' ORDER BY start_ns"}'
```

Known quirk (documented in `AGENTS.md`): omega's `RunOutput.traceId`
(`trace_…`) is NOT the OTel id — join via the persisted
`ticket_evidence.otel_trace_id`, resolved per turn by polling TrajectDB for the
newest `proofdesk-frontline-agent.run` span at-or-after turn start
(`harness/traject.ts`).
