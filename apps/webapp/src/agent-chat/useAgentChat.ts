import { useCallback, useEffect, useRef, useState } from "react";
import { AgentStream, API_BASE_URL, api } from "../lib/apiClient";
import { AGENT_MOCK, runMockStream } from "./mock";
import {
	type AgentChatSession,
	loadSessions,
	makeTitle,
	probeSession,
	saveSessions,
} from "./sessions";
import type { AgentChatEvent, DoneEval, ToolPart, Turn } from "./types";
import { parseEvent } from "./types";

export type ChatStatus = "idle" | "streaming";

/** Outcome of the most recent completed turn (evidence-handoff input). */
export interface LastDone {
	turnId: string;
	traceId?: string;
	otelTraceId?: string;
	/** report text the user sent this turn */
	report: string;
	eval: DoneEval | null;
}

export interface AgentChat {
	turns: Turn[];
	status: ChatStatus;
	error: string | null;
	/** set when a turn completes — enables the "Create ticket + evidence" bar */
	lastDone: LastDone | null;
	send: (text: string) => void;
	stop: () => void;
	/** Stored conversation history (localStorage, capped at 30). */
	sessions: AgentChatSession[];
	/** Stored session the view is attached to; null = brand-new chat. */
	activeSessionId: string | null;
	/** True when the active stored chat's backend memory has expired. */
	sessionDead: boolean;
	/** Clear the view to a brand-new empty chat (nothing is deleted). */
	newChat: () => void;
	/** Load a stored transcript and probe whether its backend memory is alive. */
	openSession: (id: string) => void;
	deleteSession: (id: string) => void;
}

let turnSeq = 0;
const nextId = () => `t${++turnSeq}`;

/** Stored transcripts keep their persisted ids; re-key on load so they can
 * never collide with fresh nextId() turns appended in this page load. */
const rekeyTurns = (msgs: Turn[]): Turn[] =>
	msgs.map((t) => ({
		...t,
		id: nextId(),
		parts: t.parts.map((p) => ({ ...p, id: nextId() })),
	}));

/**
 * SSE chat hook: session create → prompt POST → AgentStream (EventSource).
 * EventSource auto-reconnects on transient drops (reconnect-safe); a dead
 * endpoint surfaces as `error` once the source closes for good.
 * Also owns the sidebar's session history: persists the transcript on each
 * done-event, resumes a stored backend session when its memory is alive.
 */
export function useAgentChat(): AgentChat {
	const [turns, setTurns] = useState<Turn[]>([]);
	const [status, setStatus] = useState<ChatStatus>("idle");
	const [error, setError] = useState<string | null>(null);
	const [sessions, setSessions] = useState<AgentChatSession[]>([]);
	const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
	const [sessionDead, setSessionDead] = useState(false);
	const [lastDone, setLastDone] = useState<LastDone | null>(null);
	const sessionId = useRef<string | null>(null);
	/** EventSource | mock cancel fn — anything with a close(). */
	const streamRef = useRef<{ close: () => void } | null>(null);
	// mirror refs for the async/event paths (done-persist, liveness probe)
	const turnsRef = useRef<Turn[]>([]);
	const sessionsRef = useRef<AgentChatSession[]>([]);
	const activeIdRef = useRef<string | null>(null);
	/** Bumped per openSession; a probe from a superseded open is dropped. */
	const openToken = useRef(0);

	// load stored history on mount
	useEffect(() => {
		const stored = loadSessions();
		sessionsRef.current = stored;
		setSessions(stored);
	}, []);

	const endStream = useCallback(() => {
		streamRef.current?.close();
		streamRef.current = null;
		setStatus("idle");
	}, []);

	/** Single mutation path for turns — keeps the mirror ref honest. */
	const updateTurns = useCallback((fn: (ts: Turn[]) => Turn[]) => {
		turnsRef.current = fn(turnsRef.current);
		setTurns(turnsRef.current);
	}, []);

	/** Single mutation path for sessions — caps, persists, and syncs state. */
	const commitSessions = useCallback((next: AgentChatSession[]) => {
		const capped = saveSessions(next);
		sessionsRef.current = capped;
		setSessions(capped);
	}, []);

	/** Persist the finished turn: update the active session, or create one
	 * for a brand-new chat (title = first user message). */
	const persistTurn = useCallback(
		(ts: Turn[]) => {
			if (ts.length === 0) return;
			const now = Date.now();
			const existing = activeIdRef.current
				? sessionsRef.current.find((s) => s.id === activeIdRef.current)
				: undefined;
			if (existing) {
				commitSessions(
					sessionsRef.current.map((s) =>
						s.id === existing.id
							? {
									...s,
									messages: ts,
									updatedAt: now,
									backendSessionId: sessionId.current,
								}
							: s,
					),
				);
			} else {
				const firstUser = ts.find((t) => t.role === "user");
				const firstText = firstUser?.parts.find((p) => p.kind === "text");
				const created: AgentChatSession = {
					id: crypto.randomUUID(),
					title: makeTitle(firstText?.kind === "text" ? firstText.text : ""),
					createdAt: now,
					updatedAt: now,
					messages: ts,
					backendSessionId: sessionId.current,
				};
				activeIdRef.current = created.id;
				setActiveSessionId(created.id);
				commitSessions([created, ...sessionsRef.current]);
			}
		},
		[commitSessions],
	);

	const applyEvent = useCallback(
		(ev: AgentChatEvent) => {
			if (ev.type === "delta") {
				updateTurns((ts) => {
					const last = ts[ts.length - 1];
					if (!last || last.role !== "assistant") return ts;
					const parts = [...last.parts];
					const tail = parts[parts.length - 1];
					if (tail?.kind === "text") {
						parts[parts.length - 1] = { ...tail, text: tail.text + ev.text };
					} else {
						parts.push({ kind: "text", id: nextId(), text: ev.text });
					}
					return [...ts.slice(0, -1), { ...last, parts }];
				});
			} else if (ev.type === "tool") {
				updateTurns((ts) => {
					const last = ts[ts.length - 1];
					if (!last || last.role !== "assistant") return ts;
					const parts = [...last.parts];
					if (ev.state === "end") {
						// close the matching open start line, if one is still open
						let idx = -1;
						for (let i = parts.length - 1; i >= 0; i--) {
							const p = parts[i];
							if (
								p?.kind === "tool" &&
								p.name === ev.name &&
								p.state === "start"
							) {
								idx = i;
								break;
							}
						}
						const target = parts[idx];
						if (idx >= 0 && target?.kind === "tool") {
							parts[idx] = {
								...target,
								state: "end",
								ok: ev.ok,
								args: ev.args,
								result: ev.result,
							};
							return [...ts.slice(0, -1), { ...last, parts }];
						}
					}
					const fresh: ToolPart = {
						kind: "tool",
						id: nextId(),
						name: ev.name,
						state: ev.state,
						ok: ev.ok,
						args: ev.args,
						result: ev.result,
					};
					return [...ts.slice(0, -1), { ...last, parts: [...parts, fresh] }];
				});
			} else if (ev.type === "error") {
				setError(ev.message);
				endStream();
			} else {
				// done — the turn is complete. The gate may have rewritten the
				// reply: swap the streamed draft for the SHIPPED text first.
				const shippedText = ev.finalReply;
				if (shippedText) {
					updateTurns((ts) => {
						const last = ts[ts.length - 1];
						if (!last || last.role !== "assistant") return ts;
						const parts = [...last.parts];
						const tail = parts[parts.length - 1];
						if (tail?.kind === "text") {
							parts[parts.length - 1] = { ...tail, text: shippedText };
						} else {
							parts.push({ kind: "text", id: nextId(), text: shippedText });
						}
						return [...ts.slice(0, -1), { ...last, parts }];
					});
				}
				// capture the handoff input BEFORE persisting (turnsRef is synced)
				const userTurn = turnsRef.current.find((t) => t.role === "user");
				const reportText =
					userTurn?.parts.find((p) => p.kind === "text")?.text ?? "";
				setLastDone({
					turnId: ev.turnId ?? "",
					traceId: ev.traceId,
					otelTraceId: ev.otelTraceId,
					report: reportText,
					eval: ev.eval ?? null,
				});
				endStream();
				persistTurn(turnsRef.current);
			}
		},
		[endStream, persistTurn, updateTurns],
	);

	const openStream = useCallback(
		(id: string, message: string) => {
			if (AGENT_MOCK) {
				streamRef.current = { close: runMockStream(message, applyEvent) };
				return;
			}
			const stream = new AgentStream(id, API_BASE_URL);
			for (const type of ["delta", "tool", "done", "error"] as const) {
				stream.addEventListener(type, (data) => {
					const ev = parseEvent(data, type);
					if (ev) applyEvent(ev);
				});
			}
			stream.onError = () => {
				// CLOSED = gave up reconnecting; CONNECTING = native retry, sit tight
				if (stream.readyState === AgentStream.CLOSED) {
					setError("Lost the connection to the agent.");
					endStream();
				}
			};
			streamRef.current = stream;
		},
		[applyEvent, endStream],
	);

	const send = useCallback(
		(text: string) => {
			const message = text.trim();
			if (!message || status !== "idle") return;
			setError(null);
			// first prompt after an expired-memory notice "continues fresh"
			setSessionDead(false);
			setLastDone(null);
			setStatus("streaming");
			updateTurns((ts) => [
				...ts,
				{
					id: nextId(),
					role: "user",
					parts: [{ kind: "text", id: nextId(), text: message }],
				},
				{ id: nextId(), role: "assistant", parts: [] },
			]);

			void (async () => {
				try {
					if (!sessionId.current) {
						if (AGENT_MOCK) {
							sessionId.current = "mock-session";
						} else {
							const res = await api.agent.session();
							const sid = res.body.sessionId;
							if (!sid) throw new Error("No session id returned");
							sessionId.current = sid;
						}
					}
					const id = sessionId.current;
					if (!AGENT_MOCK) {
						await api.agent.prompt({
							path: { id },
							payload: { message },
						});
					}
					openStream(id, message);
				} catch (err) {
					setError(err instanceof Error ? err.message : String(err));
					endStream();
				}
			})();
		},
		[endStream, openStream, status, updateTurns],
	);

	// TODO: no server-side abort endpoint in the wire contract yet — stop() only
	// tears down the stream UI state, it does not tell the backend to cancel.
	const stop = useCallback(() => {
		setError(null);
		endStream();
	}, [endStream]);

	const newChat = useCallback(() => {
		endStream();
		updateTurns(() => []);
		sessionId.current = null;
		activeIdRef.current = null;
		setActiveSessionId(null);
		setSessionDead(false);
		setError(null);
	}, [endStream, updateTurns]);

	const openSession = useCallback(
		(id: string) => {
			const stored = sessionsRef.current.find((s) => s.id === id);
			if (!stored) return;
			const token = ++openToken.current;
			endStream();
			setError(null);
			setSessionDead(false);
			updateTurns(() => rekeyTurns(stored.messages));
			activeIdRef.current = id;
			setActiveSessionId(id);
			// Resume the same backend session when its memory is still alive;
			// otherwise the next prompt starts a fresh one (old transcript stays
			// visible, model won't remember pre-expiry context — honest v1).
			void (async () => {
				const alive = AGENT_MOCK
					? true
					: stored.backendSessionId
						? await probeSession(stored.backendSessionId)
						: false;
				if (token !== openToken.current || activeIdRef.current !== id) return;
				if (alive && stored.backendSessionId) {
					sessionId.current = stored.backendSessionId;
				} else {
					sessionId.current = null;
					setSessionDead(true);
				}
			})();
		},
		[endStream, updateTurns],
	);

	const deleteSession = useCallback(
		(id: string) => {
			commitSessions(sessionsRef.current.filter((s) => s.id !== id));
			if (activeIdRef.current === id) newChat();
		},
		[commitSessions, newChat],
	);

	return {
		turns,
		status,
		error,
		lastDone,
		send,
		stop,
		sessions,
		activeSessionId,
		sessionDead,
		newChat,
		openSession,
		deleteSession,
	};
}
