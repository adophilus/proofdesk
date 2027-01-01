import { nanoid } from "nanoid";
import {
	ChatCompletionsCompatibleProvider,
	type Message,
	runAgent,
	tool,
} from "@future-agi/omega-core";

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
// Placeholder for the phase-2b harness pipeline. Exercising the tool-calling
// flow end-to-end now; the real body runs the Playwright + code-scan
// verification harnesses and returns observed evidence.

const triageReport = tool({
	name: "triage_report",
	description:
		"Log a user's support report and return the planned verification checks. The checks have NOT been run yet.",
	inputSchema: { report: "string" },
	execute: (input) => ({
		status: "queued",
		report: typeof input.report === "string" ? input.report : "",
		plannedChecks: [
			"webapp_repro: reproduce the reported behavior on the live surface (phase 2b)",
			"code_scan: locate the responsible code path (phase 2b)",
		],
	}),
});

// ── agent spec ──────────────────────────────────────────────────────────────

const AGENT_INSTRUCTIONS = `You are the ProofDesk frontline support agent. A user filed a report (a bug, broken behavior, or feedback). For each report:

1. Restate what the user reported in one or two sentences, so they know you understood.
2. Call the triage_report tool once with their report, verbatim and unabridged.
3. Then reply to the user with:
   - the verification checks that are now queued (from the tool result),
   - an honest status line: nothing has been verified yet — the checks run next.

Hard rules:
- You have NO verification evidence until a tool result says a check ran and what it observed. NEVER claim you reproduced, verified, confirmed or fixed anything.
- If you don't know something, say "I don't know" plainly instead of guessing.
- Keep the reply short and concrete. No speculation about causes you have not observed.`;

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

	const done = (async () => {
		try {
			const output = await runAgent(
				{
					name: "ProofDesk frontline agent",
					instructions: AGENT_INSTRUCTIONS,
					model: AGENT_PROVIDER_ID,
					tools: [triageReport],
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
							emit(s, "tool", {
								name: result.name,
								state: "end",
								ok: result.ok,
								result: result.ok ? result.content : (result.error ?? "failed"),
							});
						},
					},
				},
			);
			s.lastTraceId = output.traceId;
			s.history.push({ role: "user", content: message });
			s.history.push({ role: "assistant", content: contentText(output.content) });
			emit(s, "done", { traceId: output.traceId });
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
