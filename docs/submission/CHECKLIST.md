# Submission checklist — Future AGI Hacks (submit by 7 Jan 2027, 11:59 PM IST)

Source: participant guide (spaces.geekroom.co.in/hackathons/future-agi-hacks).

| Requirement | Status | Where / note |
| --- | --- | --- |
| Problem statement chosen | ✅ | **Problem 04: Customer support and experience** — "support bots repeat the same wrong answers and make customers type 'talk to a human'" is the exact failure mode ProofDesk attacks |
| Track chosen | ✅ | **Track 1: Best agent for a real job** (uses Omega), competing for **overall winner**; the stop-halfway test maps to the durable turn loop (each turn = plan → harnesses → gate; a stopped turn leaves the evidence chain and history intact) |
| Public GitHub repo | ✅ | https://github.com/adophilus/proofdesk |
| Clear README | ✅ | `README.md` — pitch, architecture, Future AGI usage table, limitations |
| Setup steps another team could follow | ✅ | README "Quickstart" (prereqs, podman TrajectDB one-liner, `pnpm harness:install`, env keys, boot, demo commands); deeper dev map in `AGENTS.md` |
| Project runs from its public repo | ✅ | everything is in-repo; no hidden services (model key + Z.ai endpoint are the only external needs, documented) |
| Demo video ≤ 3 min | 🎬 **ACTION-FOR-USER: record it** | script + shot list ready: `docs/submission/demo-script.md` (7 shots, copy-paste commands, fallbacks) |
| The problem you solved + your stack | ✅ | README pitch + Stack + "Future AGI stack usage" table |
| Screenshots of traces and evals (bonus) | ✅ | `docs/submission/traces.md` (verbatim ATQL captures, span trees) · `docs/submission/evals.md` (real gate verdicts incl. a caught-and-regenerated draft) — captured from live fresh-DB runs |
| One paragraph: how the agent avoids hallucinating | ✅ | README "How it doesn't hallucinate" (5 layers, rubric-mapped) |
| Fair play: hard-coded answers | ✅ | none — verdicts come from live Playwright/code-scan runs; bait rule is a *behavioral* instruction, outputs are evidence-derived (see `evals.md` adversarial section) |
| Fair play: judges try unseen inputs | ✅ | unknown reports map to a generic smoke check; harness-down ⇒ `harness-error` honesty rule; the groundedness gate is input-agnostic (scores whatever the agent drafts) |
| Tell what you built before 15 Dec | ⚠️ N/A (honest) | registered 31 Dec (build window opened 15 Dec, registrations stayed open to 31 Dec — "join late and still build" per the FAQ); nothing was built before 15 Dec by design of the timeline |
| Free registration | ✅ | registered on Spaces, solo team |

## Before you hit submit (owner: human)

- [ ] Record the demo video from `docs/submission/demo-script.md`
- [ ] Glance at the three docs under `docs/submission/` — numbers there come
      from real runs on 2027-01-01; if you re-run demos before recording,
      re-capture or keep the existing ones (both are valid evidence)
- [ ] Submit from the Spaces dashboard before 7 Jan 11:59 PM IST
      (Round 1 mentoring: 9–10 Jan; finals 16 Jan)
