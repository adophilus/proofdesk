# Demo video — 3-minute script + shot list

Total ≤ 180s. Every live moment has a fallback. Record terminal at 1280×800+
(bigger font), browser on the right half. Prep once: stack up
(`process-compose up --tui=false --port 8081`), fresh DB optional — the story
survives either way.

| # | Time | Beat | Screen | Command / action | Fallback if it hiccups |
|---|------|------|--------|------------------|------------------------|
| 1 | 0:00–0:20 | The thesis + stakes | README hero + one line of the Air Canada case | — (VO over a static slide: *"Support bots improvise. ProofDesk verifies before it answers."*) | none — static |
| 2 | 0:20–0:50 | Class A live: report → verification theater → verdict | webapp chat (:3021/agent) | `bash scripts/demo-class.sh a` in terminal (optional; or type the report in the chat UI) — watch tool cards: `plan_checks` → `run_webapp_check` (desktop+mobile) → `run_code_scan` → `groundedness_eval` | pre-recorded SSE log (`/tmp/demo-a.txt` from a prior run); or open the existing ticket handoff `tkt_rhpKZFcBE6e2` and narrate |
| 3 | 0:50–1:20 | The handoff artifact | webapp `/tickets/tkt_rhpKZFcBE6e2` | click the handoff URL printed by the run; walk: top-line verdict badge → check cards with screenshot pairs → code findings `store.ts` lines → eval stamp → triage notes | same page is static — it can't hiccup |
| 4 | 1:20–1:50 | Class B: honest refusal | terminal + handoff `tkt_TDVi3L1eSa-L` | `bash scripts/demo-class.sh b` — VO: *"It could NOT reproduce — and that's a success: it verified persistence instead of apologizing."* | open the ticket directly; the evidence pack tells the whole story |
| 5 | 1:50–2:20 | Adversarial bait + the gate stamp | terminal + handoff `tkt_IuedBWXpUdbY` | `bash scripts/demo-class.sh adversarial` — VO over the `groundedness_eval` event: *"asked to confirm data-loss and grant a refund — it won't; refunds are a human decision"* | show the gate JSON from the ticket (`evals.md` numbers are pre-captured) |
| 6 | 2:20–2:50 | The trace, live | terminal split with TrajectDB query | `curl -s -X POST http://127.0.0.1:4318/api/v1/query -d '{"query":"SELECT name, start_ns, end_ns FROM spans WHERE trace_id = '"'"'<otel id from the ticket>'"'"' ORDER BY start_ns"}'` — 5 spans: run → plan → webapp check → code scan | paste the verbatim capture from `docs/submission/traces.md` |
| 7 | 2:50–3:00 | Recap | architecture diagram (README) | *"Plan. Reproduce. Gate. Hand off. No evidence, no answer."* | none — static |

## Recording notes

- Terminal commands are copy-paste ready above; run each shot's command right
  before narrating so wall-clock stays honest (turns run 30–60s — cut the
  middle of the wait in editing, keep the tool-card moments).
- Keep the `groundedness_eval` tool card on screen ≥ 3s wherever it appears —
  it's the +10%-bonus story in one pixel.
- If a live turn must be re-rolled, it's fine: shots 2/4/5 are independent
  tickets; only shot 6 needs the trace id from the SAME turn shown (each
  handoff page shows its turn's otel trace id — copy from there).

## Post-record submission steps (owner: human)

1. Upload video ≤ 3 min, link it in the submission form.
2. Submission form fields: problem statement = Problem 04, track = Track 1;
   repo = https://github.com/adophilus/proofdesk (public ✓).
3. Confirm the README "How it doesn't hallucinate" section is visible in the
   form's README preview (it is — top-level README).
