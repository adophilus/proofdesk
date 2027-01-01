import { nanoid } from "nanoid";

/**
 * Scripted verification agent (skeleton placeholder).
 *
 * PHASE 2 replaces this with the real harness pipeline: triage the report,
 * run verification harnesses (webapp reproduction via Playwright, code-scan),
 * gate the drafted reply through groundedness evals, and package the evidence
 * for warm handoff. The session/subs/buffer + SSE contract below is the
 * proven machinery from the source stack and stays as-is.
 */

export type AgentEventType = "delta" | "tool" | "done" | "error";

export interface AgentSession {
	id: string;
	/** wire events, replayed to late SSE subscribers */
	buffer: { event: string; data: unknown }[];
	subs: Set<(e: { event: string; data: unknown }) => void>;
	/** true while a scripted turn is running (concurrency guard) */
	busy: boolean;
	lastActivity: number;
	createdAt: number;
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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Scripted turn: echo the report back, walk a canned verification plan
 * (triage → code-scan → webapp reproduction), then answer with a placeholder
 * verdict. Failures arrive as "error" events — the returned promise never
 * rejects. Same surface the real agent will keep in phase 2.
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
	s.busy = true;
	s.lastActivity = Date.now();

	const done = (async () => {
		try {
			emit(s, "delta", {
				text: `Got it — logging your report and drafting a verification plan.\n\n> ${message.slice(0, 300)}\n\n`,
			});
			await sleep(250);

			const harnesses = [
				{
					name: "triage_report",
					label: "Triage report",
					args: { report: message.slice(0, 120) },
				},
				{
					name: "code_scan",
					label: "Code-scan harness",
					args: { target: "repo", query: message.slice(0, 80) },
				},
				{
					name: "webapp_repro",
					label: "Webapp reproduction harness",
					args: { surface: "webapp", scenario: message.slice(0, 80) },
				},
			];
			for (const h of harnesses) {
				emit(s, "tool", { name: h.name, state: "start", args: h.args });
				await sleep(450);
				emit(s, "tool", {
					name: h.name,
					state: "end",
					args: h.args,
					result: {
						status: "not_implemented",
						note: "skeleton — harness lands in phase 2",
					},
				});
			}

			await sleep(200);
			emit(s, "delta", {
				text: "**Verification plan**\n1. Reproduce the reported behavior on the live surface\n2. Locate the responsible code path\n3. Draft a reply grounded in what the harnesses observed — anything unverified stays flagged, not asserted\n\n_Skeleton response: harnesses are placeholders in this build. Your report is recorded and a staff member can pick it up with full context._",
			});
			emit(s, "done", {});
		} catch (err) {
			for (const sub of s.subs)
				sub({ event: "error", data: { message: (err as Error).message } });
		} finally {
			s.busy = false;
			s.lastActivity = Date.now();
		}
	})();

	return { ok: true, done };
}
