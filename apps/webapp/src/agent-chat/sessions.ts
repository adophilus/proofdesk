// Agent chat session history — localStorage persistence, backend liveness
// probe, and display helpers (grouping, relative time) for the sidebar.

import { api } from "../lib/apiClient";
import type { Turn } from "./types";

const STORAGE_KEY = "proofdesk-agent-sessions";
const MAX_SESSIONS = 30;

export interface AgentChatSession {
	id: string;
	/** First user message, truncated (~40 chars). */
	title: string;
	createdAt: number;
	updatedAt: number;
	/** Full transcript of parts (text + tool), same shape the chat renders. */
	messages: Turn[];
	/** Backend session this transcript belongs to; probed before resume. */
	backendSessionId: string | null;
}

export function loadSessions(): AgentChatSession[] {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return [];
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter(
			(s): s is AgentChatSession =>
				!!s &&
				typeof s === "object" &&
				typeof (s as AgentChatSession).id === "string" &&
				Array.isArray((s as AgentChatSession).messages),
		);
	} catch {
		return [];
	}
}

/** Cap at MAX_SESSIONS (least-recently-updated evicted), sort newest first,
 * persist. Returns the capped copy so callers keep state in sync. */
export function saveSessions(list: AgentChatSession[]): AgentChatSession[] {
	const capped = [...list]
		.sort((a, b) => b.updatedAt - a.updatedAt)
		.slice(0, MAX_SESSIONS);
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(capped));
	} catch {
		// private mode / quota — history just won't survive a reload
	}
	return capped;
}

export function makeTitle(text: string): string {
	const clean = text.replace(/\s+/g, " ").trim();
	if (!clean) return "New report";
	return clean.length > 40 ? `${clean.slice(0, 40).trimEnd()}…` : clean;
}

/** agent.liveness — can the backend resume memory for this session? */
export async function probeSession(backendSessionId: string): Promise<boolean> {
	try {
		const res = await api.agent.liveness({ path: { id: backendSessionId } });
		return res.body.alive === true;
	} catch {
		return false;
	}
}

// ——— sidebar display helpers ———

export interface SessionGroup {
	label: string;
	items: AgentChatSession[];
}

/** Bucket into Today / Previous 7 days / Older. `list` arrives newest-first
 * from saveSessions; empty groups are dropped. */
export function groupSessions(
	list: AgentChatSession[],
	labels: { today: string; previous7: string; older: string },
): SessionGroup[] {
	const startOfToday = new Date().setHours(0, 0, 0, 0);
	const weekAgo = startOfToday - 7 * 86_400_000;
	const today: AgentChatSession[] = [];
	const previous7: AgentChatSession[] = [];
	const older: AgentChatSession[] = [];
	for (const s of list) {
		if (s.updatedAt >= startOfToday) today.push(s);
		else if (s.updatedAt >= weekAgo) previous7.push(s);
		else older.push(s);
	}
	return [
		{ label: labels.today, items: today },
		{ label: labels.previous7, items: previous7 },
		{ label: labels.older, items: older },
	].filter((g) => g.items.length > 0);
}

/** Compact relative time for list rows: now / 5m / 3h / 2d / Mar 7. */
export function relativeTime(ts: number): string {
	const minutes = Math.floor((Date.now() - ts) / 60_000);
	if (minutes < 1) return "now";
	if (minutes < 60) return `${minutes}m`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h`;
	const days = Math.floor(hours / 24);
	if (days < 7) return `${days}d`;
	return new Date(ts).toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
	});
}
