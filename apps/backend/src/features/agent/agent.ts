import { nanoid } from "nanoid";
import {
	ChatCompletionsCompatibleProvider,
	type Message,
	runAgent,
	tool,
} from "@future-agi/omega-core";
import { runCodeScan } from "./harness/code-scan";
import { runWebappCheck, type WebappCheckResult } from "./harness/webapp-check";
import { resolveOtelTraceId } from "./harness/traject";

/**
 * Real Omega agent (phase 2a).
 *
 * The model answers from observed evidence only — the product thesis is "AI
 * agents hallucinate, build ones that don't": until harnesses (phase 2b)
 * produce evidence, the agent logs the report, plans verification checks and
 * labels everything unverified. Phase 2b swaps `triage_report`'s stub body for
 * the real harness pipeline; phase 2c gates the drafted reply through ALK
 * groundedness evals. The session/subs/buffer + SSE wire contract from the
 * skeleton is unchanged.
 */

export type AgentEventType = "delta" | "tool" | "done" | "error";

export interface AgentSession {
	id: string;
	/** wire events, replayed to late SSE subscribers */
	buffer: { event: string; data: unknown }[];
	subs: Set<(e: { event: string; data: unknown }) => void>;
	/** true while a turn is running (concurrency guard) */
	busy: boolean;
	lastActivity: number;
	createdAt: number;
	/** omega Message[] transcript, carried across turns of the session */
	history: Message[];
	/** traceId of the most recent completed turn (TrajectDB lookup) */
	lastTraceId?: string;
	/** OTel W3C trace id of the most recent completed turn (TrajectDB join key) */
	lastOtelTraceId?: string;
	/** evidence bundle of the most recent completed turn (phase-2c pack input) */
	lastEvidence?: {
		turnId: string;
		webapp?: WebappCheckResult;
		codeScan?: unknown;
	};
}

export const sessions = new Map<string, AgentSession>();

const MAX_BUFFER = 500;

function emit(s: AgentSession, event: AgentEventType, data: unknown) {
	s.buffer.push({ event, data });
	if (s.buffer.length > MAX_BUFFER) s.buffer.shift();
	for (const sub of s.subs) sub({ event, data });
}

export function createAgentSession(): AgentSession {
	const s: AgentSession = {
		id: `agt_${nanoid(12)}`,
		buffer: [],
		subs: new Set(),
		busy: false,
		lastActivity: Date.now(),
		createdAt: Date.now(),
		history: [],
	};
	sessions.set(s.id, s);
	return s;
}

export function disposeSession(s: AgentSession) {
	s.busy = false;
	s.subs.clear();
	sessions.delete(s.id);
}

export function subscribeAgent(
	s: AgentSession,
	fn: (e: { event: string; data: unknown }) => void,
): () => void {
	s.subs.add(fn);
	return () => {
		s.subs.delete(fn);
	};
}

// ── model provider ──────────────────────────────────────────────────────────
// Z.ai coding plan (OpenAI-compatible chat completions). Omega's builtin
// `zai:` route pins the pay-as-you-go URL, which rejects coding-plan keys, so
// the provider is built directly with the coding-plan base URL.

const AGENT_PROVIDER_ID = "zai-coding-plan";

const provider = new ChatCompletionsCompatibleProvider({
	id: AGENT_PROVIDER_ID,
	model: "glm-5.3-flash",
	baseUrl: process.env.ZAI_BASE_URL?.trim() || "https://api.z.ai/api/coding/paas/v4",
	apiKey: process.env.ZAI_API_KEY?.trim(),
});

// ── tools ───────────────────────────────────────────────────────────────────
// The verification pipeline: plan → reproduce (webapp) → locate (code scan).
// Every tool result the model sees is OBSERVED EVIDENCE; the response rule is
// evidence-only (nothing may be claimed that a tool result does not support).

const planChecks = tool({
	name: "plan_checks",
	description:
		"Draft 2-4 concrete verification checks BEFORE running anything. Call this first, with the checks you intend to run and what each would prove.",
	inputSchema: {
		report: "string",
		checks: ["string"],
	},
	execute: (input) => {
		const checks = Array.isArray(input.checks)
			? input.checks.filter((c) => typeof c === "string" && c.trim())
			: [];
		if (checks.length === 0) {
			return {
				status: "rejected",
				plan: [],
				nextStep: "no checks drafted — draft 2-4 named checks and call plan_checks again",
			};
		}
		return {
			status: "planned",
			plan: checks,
			nextStep: "now run run_webapp_check with the user's report, then run_code_scan",
		};
	},
});

const webappCheck = tool({
	name: "run_webapp_check",
	description:
		"Reproduce the reported behavior against the LIVE product in a real browser: desktop AND mobile viewports, with screenshots. Returns per-viewport verdicts and evidence paths.",
	inputSchema: { report: "string" },
	execute: (input) =>
		runWebappCheck(typeof input.report === "string" ? input.report : "", `turn_${nanoid(8)}`),
});

const codeScan = tool({
	name: "run_code_scan",
	description:
		"Static scan of the product source: locate the code path the report is about and surface exact lines. Fast, no browser.",
	inputSchema: { report: "string" },
	execute: (input) => runCodeScan(typeof input.report === "string" ? input.report : ""),
});

// ── agent spec ──────────────────────────────────────────────────────────────

const AGENT_INSTRUCTIONS = `You are the ProofDesk frontline support agent. A user filed a report (a bug, broken behavior, or feedback). You VERIFY before you answer — never from memory or plausibility. For each report:

1. Restate what the user reported in one or two sentences.
2. Call plan_checks with 2-4 concrete named checks and what each would prove.
3. Run run_webapp_check with the user's report verbatim, then run_code_scan with it too.
4. Reply ONLY from the tool results, structured as:
   - Repro status: reproduced / could not reproduce / check failed to run
   - Checks run: each check and its verdict (desktop vs mobile when they differ)
   - Evidence: cite the screenshot paths and code lines the tools returned
   - Next step: what should happen now (fix, workaround, escalation)

Hard rules:
- NEVER claim you reproduced, verified, confirmed or fixed anything unless a tool result says so. If run_webapp_check returns harness-error, say the check infrastructure failed — do NOT guess what the result would have been.
- If the evidence contradicts the report, say plainly "could not reproduce" and list exactly what you verified instead. That is a success, not an apology.
- If you don't know something, say "I don't know" instead of guessing.
- Keep the reply short and concrete.`;

const contentText = (content: string | Message["content"]): string => {
	if (typeof content === "string") return content;
	if (Array.isArray(content)) {
		return content
			.map((part) =>
				typeof part === "object" && part !== null && "text" in part
					? String((part as { text: unknown }).text)
					: "",
			)
			.join("");
	}
	return String(content ?? "");
};

/**
 * Real turn: omega runAgent over the session transcript, streamed onto the
 * wire contract (delta | tool | done | error). The returned promise never
 * rejects — failures arrive as "error" events.
 */
export function promptAgent(
	s: AgentSession,
	message: string,
):
	| {
			ok: false;
			error: string;
	  }
	| { ok: true; done: Promise<void> } {
	if (s.busy) {
		return { ok: false, error: "Session is already streaming" };
	}
	if (!process.env.ZAI_API_KEY?.trim()) {
		return {
			ok: false,
			error: "Model provider not configured: ZAI_API_KEY missing in root .env",
		};
	}
	s.busy = true;
	s.lastActivity = Date.now();
	const turnId = `turn_${nanoid(8)}`;
	const turnStartNs = BigInt(Date.now()) * 1_000_000n;

	const done = (async () => {
		try {
			const output = await runAgent(
				{
					name: "ProofDesk frontline agent",
					instructions: AGENT_INSTRUCTIONS,
					model: AGENT_PROVIDER_ID,
					tools: [planChecks, webappCheck, codeScan],
				},
				message,
				{
					providers: [provider],
					run: {
						history: s.history,
						onModelStreamEvent: (event) => {
							if (
								event.kind === "model.stream.delta" &&
								typeof event.content === "string"
							) {
								emit(s, "delta", { text: event.content });
							}
							// "model.stream.reasoning" stays internal: it is the
							// model thinking, not answer text for the user.
						},
						onToolExecutionStarted: (call) => {
							emit(s, "tool", {
								name: call.name,
								state: "start",
								args: call.arguments,
							});
						},
						onToolExecutionSettled: (result) => {
							const payload = result.ok ? result.content : (result.error ?? "failed");
							// stash harness evidence for the phase-2c evidence pack
							s.lastEvidence ??= { turnId };
							if (result.ok && result.name === "run_webapp_check") {
								s.lastEvidence.webapp = payload as WebappCheckResult;
							}
							if (result.ok && result.name === "run_code_scan") {
								s.lastEvidence.codeScan = payload;
							}
							emit(s, "tool", {
								name: result.name,
								state: "end",
								ok: result.ok,
								result: payload,
							});
						},
					},
				},
			);
			s.lastTraceId = output.traceId;
			// resolve the OTel W3C join key — omega's traceId is NOT the OTel id
			s.lastOtelTraceId = (await resolveOtelTraceId(turnStartNs)) ?? undefined;
			s.history.push({ role: "user", content: message });
			s.history.push({ role: "assistant", content: contentText(output.content) });
			emit(s, "done", {
				traceId: output.traceId,
				otelTraceId: s.lastOtelTraceId,
				turnId,
			});
		} catch (err) {
			emit(s, "error", {
				message:
					err instanceof Error
						? err.message
						: "Agent turn failed for an unknown reason",
			});
		} finally {
			s.busy = false;
			s.lastActivity = Date.now();
		}
	})();

	return { ok: true, done };
}
