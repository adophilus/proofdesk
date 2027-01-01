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
	args?: unknown;
	result?: unknown;
}

export interface DoneEvent {
	type: "done";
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
					args: data.args,
					result: data.result,
				};
			case "error":
				return {
					type: "error",
					message: String(data.message ?? "unknown error"),
				};
			case "done":
				return { type: "done" };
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
