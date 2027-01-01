/**
 * EventSource wrapper for Agent SSE stream (GET /api/agent/stream/:id).
 * Dispatches named events: delta | tool | ui | done | error.
 * `eventSourceImpl` is injectable so node smoke tests can shim EventSource.
 */

export interface AgentEventSourceInstance {
	addEventListener(type: string, listener: (event: MessageEvent) => void): void;
	close(): void;
}

export type AgentEventSourceConstructor = new (
	url: string,
	options?: { withCredentials?: boolean },
) => AgentEventSourceInstance;

export type AgentStreamEvent = "delta" | "tool" | "ui" | "done" | "error";
export type AgentStreamListener = (data: Record<string, unknown>) => void;

export interface AgentStreamOptions {
	sessionId: string;
	/** Backend origin. Defaults to http://127.0.0.1:3020. */
	baseUrl?: string;
	withCredentials?: boolean;
	eventSourceImpl?: AgentEventSourceConstructor;
}

export class AgentStream {
	private readonly source: AgentEventSourceInstance;
	private readonly listeners = new Map<
		AgentStreamEvent,
		Set<AgentStreamListener>
	>();

	constructor(options: AgentStreamOptions) {
		const impl =
			options.eventSourceImpl ??
			(globalThis.EventSource as AgentEventSourceConstructor | undefined);
		if (!impl) {
			throw new Error(
				"AgentStream: no EventSource implementation available (pass eventSourceImpl in node)",
			);
		}
		const base = options.baseUrl ?? "http://127.0.0.1:3020";
		this.source = new impl(`${base}/api/agent/stream/${options.sessionId}`, {
			withCredentials: options.withCredentials ?? true,
		});
		for (const type of ["delta", "tool", "ui", "done", "error"] as const) {
			this.source.addEventListener(type, (event) => {
				this.dispatch(type, event);
			});
		}
	}

	/** Register a handler; returns an unsubscribe function. */
	on(type: AgentStreamEvent, handler: AgentStreamListener): () => void {
		const set = this.listeners.get(type) ?? new Set<AgentStreamListener>();
		set.add(handler);
		this.listeners.set(type, set);
		return () => set.delete(handler);
	}

	/** Stop the stream and drop all handlers. */
	close(): void {
		for (const set of this.listeners.values()) set.clear();
		this.listeners.clear();
		this.source.close();
	}

	private dispatch(type: AgentStreamEvent, event: MessageEvent): void {
		let data: Record<string, unknown> = {};
		try {
			data = JSON.parse(String(event.data ?? "{}"));
		} catch {
			// non-JSON frame: ignore payload, handlers still see the event
		}
		const set = this.listeners.get(type);
		if (!set) return;
		for (const handler of set) handler(data);
	}
}
