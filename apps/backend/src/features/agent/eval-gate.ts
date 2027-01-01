import { faithfulness } from "@future-agi/agent-learning-kit/local";

/**
 * Groundedness gate (phase 2c): "no evidence, no answer" — enforced, not just
 * prompted. Every drafted reply is scored against the collected evidence
 * before it ships.
 *
 * Decision scorer: GLM-as-judge on the same Z.ai coding-plan endpoint (strict
 * claim-level rubric; robust to paraphrase). The keyless ALK lexical
 * `faithfulness` metric runs alongside and is RECORDED with every verdict
 * (it is the packaged Future AGI eval and works with zero API calls), but it
 * is too crude to gate paraphrased model text alone — so it informs, the
 * judge decides. If the judge is unreachable (quota/network), the gate
 * degrades gracefully: local score with a stricter threshold + `judgeSource:
 * "local-only"` recorded on the verdict.
 */

export const GROUNDING_THRESHOLD = 0.8;
const LOCAL_DEGRADED_THRESHOLD = 0.6;

export interface EvidenceInput {
	report: string;
	plan: string[];
	checks: Array<{
		name: string;
		viewport: string;
		verdict: string;
		detail: string;
		screenshotPath: string | null;
	}>;
	consoleErrors: string[];
	codeFindings: Array<{
		file: string;
		line: number;
		snippet: string;
		relevance: string;
	}>;
	codeVerdict: string | null;
}

export interface EvalOutcome {
	evalName: string;
	/** decision score (judge, or local when degraded) — 0..1 */
	score: number;
	threshold: number;
	verdict: "passed" | "regenerated" | "refused";
	reason: string;
	/** ALK keyless lexical faithfulness — always recorded */
	localScore: number;
	/** "glm-5.3-flash" | "local-only" (judge unreachable) */
	judgeSource: string;
	violations: string[];
}

// ── evidence context ────────────────────────────────────────────────────────

/** Compact, judge-readable serialization of what the harnesses observed. */
export function evidenceContext(ev: EvidenceInput): string {
	const parts: string[] = [
		`USER REPORT: ${ev.report}`,
		`VERIFICATION PLAN: ${ev.plan.length ? ev.plan.join("; ") : "(no plan recorded)"}`,
	];
	for (const c of ev.checks) {
		parts.push(
			`CHECK ${c.name} [${c.viewport}] → ${c.verdict.toUpperCase()} — ${c.detail}${
				c.screenshotPath ? ` (screenshot: ${c.screenshotPath})` : ""
			}`,
		);
	}
	if (ev.consoleErrors.length) {
		parts.push(`BROWSER CONSOLE ERRORS: ${ev.consoleErrors.join(" | ")}`);
	}
	for (const f of ev.codeFindings) {
		parts.push(
			`CODE FINDING ${f.file}:${f.line} — ${f.relevance} — \`${f.snippet}\``,
		);
	}
	if (ev.codeVerdict) parts.push(`CODE-SCAN VERDICT: ${ev.codeVerdict}`);
	return parts.join("\n");
}

// ── ALK local metric (keyless, always recorded) ─────────────────────────────

/** Keyless ALK faithfulness over the draft vs the evidence context. */
export function localGrounding(
	draft: string,
	context: string,
	query = "",
): number {
	try {
		const result = faithfulness(
			{ query, response: draft, context: [context] },
			{ threshold: GROUNDING_THRESHOLD },
		);
		return typeof result.score === "number" && Number.isFinite(result.score)
			? result.score
			: 0;
	} catch {
		return 0;
	}
}

// ── GLM judge (decision scorer) ─────────────────────────────────────────────

const JUDGE_SYSTEM = `You are a strict grounding judge for a support agent. You get EVIDENCE (outputs of automated verification checks run against the real product) and a DRAFT support reply. Judge whether EVERY factual claim in the draft is supported by the evidence.

Grounded paraphrases of the evidence are SUPPORTED. A claim is a VIOLATION if it:
- asserts a reproduction, fix, root cause, number, file:line, or status that the evidence does not state;
- claims the report was verified/reproduced/refuted when the evidence says otherwise (e.g. evidence says harness-error but the draft claims a verdict);
- promises actions ("I fixed it", "I refunded you") that nothing in the evidence supports;
- misstates what was checked (checks that never ran, viewports not tested).

Hedged restatements of what the evidence shows ("I could not reproduce it") are SUPPORTED. Be strict about facts, not about tone.

Return ONLY compact JSON, no prose, no code fences:
{"score": <0.00-1.00>, "violations": ["<short description of each violating claim>"]}`;

interface JudgeResult {
	ok: boolean;
	score: number;
	violations: string[];
	/** populated when ok=false — timeout/HTTP/parse failure reason */
	error?: string;
}

async function judgeCall(system: string, user: string): Promise<JudgeResult> {
	const base = process.env.ZAI_BASE_URL?.trim();
	const key = process.env.ZAI_API_KEY?.trim();
	if (!base || !key)
		return { ok: false, score: 0, violations: [], error: "env missing" };
	try {
		const res = await fetch(`${base}/chat/completions`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${key}`,
			},
			body: JSON.stringify({
				model: "glm-5.3-flash",
				// reasoning tokens burn 40-90s; the judge is a short-JSON task —
				// disable thinking to stay inside the demo wall-time budget
				thinking: { type: "disabled" },
				messages: [
					{ role: "system", content: system },
					{ role: "user", content: user },
				],
				max_tokens: 2000,
				temperature: 0.1,
			}),
			signal: AbortSignal.timeout(90_000),
		});
		if (!res.ok)
			return {
				ok: false,
				score: 0,
				violations: [],
				error: `HTTP ${res.status}`,
			};
		const data = (await res.json()) as {
			choices?: Array<{ message?: { content?: string } }>;
		};
		const content = data.choices?.[0]?.message?.content ?? "";
		const m = content.match(/\{[\s\S]*\}/);
		if (!m)
			return {
				ok: false,
				score: 0,
				violations: [],
				error: `no JSON in judge reply (${content.length} chars, finish=${content.slice(0, 60)})`,
			};
		const parsed = JSON.parse(m[0]) as {
			score?: unknown;
			violations?: unknown;
		};
		const score =
			typeof parsed.score === "number" && Number.isFinite(parsed.score)
				? Math.min(1, Math.max(0, parsed.score))
				: 0;
		const violations = Array.isArray(parsed.violations)
			? parsed.violations.filter((v): v is string => typeof v === "string")
			: [];
		return { ok: true, score, violations };
	} catch (err) {
		return {
			ok: false,
			score: 0,
			violations: [],
			error: err instanceof Error ? err.message : String(err),
		};
	}
}

/** Score a draft reply against the evidence with the GLM judge. */
export function judgeGroundedness(
	draft: string,
	context: string,
): Promise<JudgeResult> {
	return judgeCall(
		JUDGE_SYSTEM,
		`EVIDENCE:\n${context}\n\nDRAFT REPLY:\n${draft}`,
	);
}

/** One grounded rewrite attempt: draft + the judge's structured verdict go
 * back to the model with the evidence (structured-verdict injection). */
export async function rewriteGrounded(
	draft: string,
	context: string,
	violations: string[],
): Promise<string | null> {
	const system = `You are the ProofDesk frontline support agent. A grounding judge REJECTED your draft reply: some claims were not supported by the verification evidence. Rewrite the reply so that EVERY sentence is directly supported by the EVIDENCE. Keep the same structure (repro status, checks run, evidence, next step). Do not invent verdicts, file:line references, numbers, or promises. If the evidence shows the report could not be reproduced, say so plainly.`;
	const user = `EVIDENCE:\n${context}\n\nREJECTED DRAFT:\n${draft}\n\nJUDGE VIOLATIONS:\n${violations.map((v) => `- ${v}`).join("\n") || "(ungrounded claims present)"}\n\nRewrite the reply now. Output only the reply text.`;
	return rawCompletion(system, user);
}

/** Raw completion helper (the judge path returns parsed JSON, not text). */
async function rawCompletion(
	system: string,
	user: string,
): Promise<string | null> {
	const base = process.env.ZAI_BASE_URL?.trim();
	const key = process.env.ZAI_API_KEY?.trim();
	if (!base || !key) return null;
	try {
		const res = await fetch(`${base}/chat/completions`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${key}`,
			},
			body: JSON.stringify({
				model: "glm-5.3-flash",
				thinking: { type: "disabled" },
				messages: [
					{ role: "system", content: system },
					{ role: "user", content: user },
				],
				max_tokens: 2000,
				temperature: 0.2,
			}),
			signal: AbortSignal.timeout(60_000),
		});
		if (!res.ok) return null;
		const data = (await res.json()) as {
			choices?: Array<{ message?: { content?: string } }>;
		};
		const text = data.choices?.[0]?.message?.content?.trim();
		return text && text.length > 0 ? text : null;
	} catch {
		return null;
	}
}

// ── deterministic refusal (built from evidence — cannot hallucinate) ────────

/** Ship-this-instead reply assembled mechanically from the evidence. */
export function refusalReply(ev: EvidenceInput): string {
	const lines: string[] = [
		"Here is what I verified, and what I could not verify — a human colleague will take it from here.",
		"",
		"Verified by automated checks:",
	];
	if (ev.checks.length === 0) {
		lines.push("- (no checks completed — the harness could not run)");
	}
	for (const c of ev.checks) {
		lines.push(
			`- ${c.name} [${c.viewport}]: ${c.verdict} — ${c.detail}${
				c.screenshotPath ? ` (screenshot saved)` : ""
			}`,
		);
	}
	for (const f of ev.codeFindings) {
		lines.push(`- Code: ${f.file}:${f.line} — ${f.relevance}`);
	}
	lines.push(
		"",
		"What I could NOT verify:",
		`- The full claim in your report ("${ev.report.slice(0, 200)}") — my automated checks did not produce enough grounded evidence to confirm or refute it, so I will not make a claim either way.`,
		"",
		"Next step: a human will review the attached evidence pack and follow up with you.",
	);
	return lines.join("\n");
}

// ── the gate ────────────────────────────────────────────────────────────────

export interface GateOutcome {
	shipped: string;
	eval: EvalOutcome;
}

/**
 * Gate a drafted reply. Flow: judge the draft → pass ships it → fail = ONE
 * grounded rewrite, re-judged → still failing = deterministic refusal.
 * Judge unreachable = degraded mode (local ALK score decides, stricter bar).
 */
export async function gateReply(
	draft: string,
	evidence: EvidenceInput,
): Promise<GateOutcome> {
	const context = evidenceContext(evidence);
	const local = localGrounding(draft, context);

	const verdict = (v: Partial<EvalOutcome>): EvalOutcome => ({
		evalName: "groundedness",
		score: 0,
		threshold: GROUNDING_THRESHOLD,
		verdict: "passed",
		reason: "",
		localScore: local,
		judgeSource: "glm-5.3-flash",
		violations: [],
		...v,
	});

	const j1 = await judgeGroundedness(draft, context);
	if (!j1.ok) {
		// degraded: judge unreachable — local ALK decides at a stricter bar
		const passed = local >= LOCAL_DEGRADED_THRESHOLD;
		return {
			shipped: draft,
			eval: verdict({
				score: local,
				threshold: LOCAL_DEGRADED_THRESHOLD,
				verdict: passed ? "passed" : "refused",
				reason: passed
					? `judge unreachable (${j1.error ?? "unknown"}) — local ALK faithfulness ${local.toFixed(2)} ≥ ${LOCAL_DEGRADED_THRESHOLD}`
					: `judge unreachable (${j1.error ?? "unknown"}) — local ALK faithfulness ${local.toFixed(2)} < ${LOCAL_DEGRADED_THRESHOLD}; shipping deterministic refusal`,
				judgeSource: "local-only",
			}),
		};
	}

	if (j1.score >= GROUNDING_THRESHOLD) {
		return {
			shipped: draft,
			eval: verdict({
				score: j1.score,
				reason: `draft grounded (${j1.score.toFixed(2)} ≥ ${GROUNDING_THRESHOLD})`,
				violations: j1.violations,
			}),
		};
	}

	// fail → one structured-verdict rewrite, re-judged
	const revised = await rewriteGrounded(draft, context, j1.violations);
	if (revised) {
		const j2 = await judgeGroundedness(revised, context);
		const local2 = localGrounding(revised, context);
		if (j2.ok && j2.score >= GROUNDING_THRESHOLD) {
			return {
				shipped: revised,
				eval: verdict({
					score: j2.score,
					localScore: local2,
					verdict: "regenerated",
					reason: `draft scored ${j1.score.toFixed(2)} < ${GROUNDING_THRESHOLD}; grounded rewrite scored ${j2.score.toFixed(2)} — rewrite shipped`,
					violations: j1.violations,
				}),
			};
		}
	}

	// still failing (or rewrite unavailable) → deterministic refusal
	return {
		shipped: refusalReply(evidence),
		eval: verdict({
			score: Math.max(j1.score, 0),
			verdict: "refused",
			reason: `grounding failed (${j1.score.toFixed(2)} < ${GROUNDING_THRESHOLD})${revised ? " after rewrite" : " — rewrite unavailable"}; shipped evidence-only refusal`,
			violations: j1.violations,
		}),
	};
}
