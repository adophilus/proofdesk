// ——— SSE wire contract ———
// POST /api/agent/session        → { sessionId }
// POST /api/agent/prompt/:id     { message } → ok (events arrive on the stream)
// GET  /api/agent/stream/:id     SSE: delta | tool | done | error

export interface DeltaEvent {
	type: "delta";
	text: string;
}

export interface ToolEvent {
	type: "tool";
	name: string;
	state: "start" | "end";
	/** end events only — false when the tool call itself errored */
	ok?: boolean;
	args?: unknown;
	result?: unknown;
}

export interface DoneEval {
	evalName: string;
	score: number;
	threshold: number;
	verdict: "passed" | "regenerated" | "refused";
	reason: string;
	localScore: number;
	judgeSource: string;
	violations: string[];
}

export interface DoneEvent {
	type: "done";
	traceId?: string;
	otelTraceId?: string;
	turnId?: string;
	/** the shipped reply (post-gate) — replaces the streamed draft when the
	 * groundedness gate regenerated or refused it */
	finalReply?: string;
	eval?: DoneEval;
}

export interface ErrorEvent {
	type: "error";
	message: string;
}

export type AgentChatEvent = DeltaEvent | ToolEvent | DoneEvent | ErrorEvent;

export function parseEvent(raw: string, type: string): AgentChatEvent | null {
	try {
		const data = JSON.parse(raw) as Record<string, unknown>;
		switch (type) {
			case "delta":
				return { type: "delta", text: String(data.text ?? "") };
			case "tool":
				return {
					type: "tool",
					name: String(data.name ?? ""),
					state: data.state === "end" ? "end" : "start",
					ok: typeof data.ok === "boolean" ? data.ok : undefined,
					args: data.args,
					result: data.result,
				};
			case "error":
				return {
					type: "error",
					message: String(data.message ?? "unknown error"),
				};
			case "done":
				return {
					type: "done",
					traceId: typeof data.traceId === "string" ? data.traceId : undefined,
					otelTraceId:
						typeof data.otelTraceId === "string" ? data.otelTraceId : undefined,
					turnId: typeof data.turnId === "string" ? data.turnId : undefined,
					finalReply:
						typeof data.finalReply === "string" ? data.finalReply : undefined,
					eval:
						typeof data.eval === "object" && data.eval !== null
							? (data.eval as DoneEval)
							: undefined,
				};
			default:
				return null;
		}
	} catch {
		return null;
	}
}

// ——— chat model ———

export interface TextPart {
	kind: "text";
	id: string;
	text: string;
}

export interface ToolPart {
	kind: "tool";
	id: string;
	name: string;
	state: "start" | "end";
	ok?: boolean;
	args?: unknown;
	result?: unknown;
}

export type Part = TextPart | ToolPart;

export interface Turn {
	id: string;
	role: "user" | "assistant";
	parts: Part[];
}

/** Human labels for the verification-harness tool names. */
export function toolLabel(name: string): string {
	switch (name) {
		case "plan_checks":
			return "Plan verification checks";
		case "run_webapp_check":
			return "Webapp reproduction harness";
		case "run_code_scan":
			return "Code-scan harness";
		case "groundedness_eval":
			return "Groundedness gate (Future AGI eval)";
		// legacy persisted sessions (phase-2a mock names)
		case "triage_report":
			return "Triage report";
		case "code_scan":
			return "Code-scan harness";
		case "webapp_repro":
			return "Webapp reproduction harness";
		case "mobile_repro":
			return "Mobile reproduction harness";
		default:
			return name;
	}
}
