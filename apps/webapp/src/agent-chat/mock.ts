// ponytail: dev-only mock of the agent SSE stream so the chat can be demoed
// before the backend exists. Enable with VITE_AGENT_MOCK=1 (flagged in the
// UI); remove once the real agent ships.
import type { AgentChatEvent } from "./types";

/** True when the dev mock flag is on. */
export const AGENT_MOCK: boolean = import.meta.env.VITE_AGENT_MOCK === "1";

/** Scripted event stream — mirrors the backend skeleton's scripted agent. */
export function runMockStream(
	message: string,
	emit: (ev: AgentChatEvent) => void,
): () => void {
	const timers: ReturnType<typeof setTimeout>[] = [];
	const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));

	at(150, () =>
		emit({
			type: "delta",
			text: `Got it — logging your report and drafting a verification plan.\n\n> ${message.slice(0, 300)}\n\n`,
		}),
	);

	const harnesses = [
		{
			name: "triage_report",
			label: "Triage report",
			args: { report: message.slice(0, 120) },
		},
		{ name: "code_scan", label: "Code-scan harness", args: { target: "repo" } },
		{
			name: "webapp_repro",
			label: "Webapp reproduction harness",
			args: { surface: "webapp" },
		},
	];
	let t = 400;
	for (const h of harnesses) {
		const start = t;
		const end = t + 550;
		at(start, () =>
			emit({ type: "tool", name: h.name, state: "start", args: h.args }),
		);
		at(end, () =>
			emit({
				type: "tool",
				name: h.name,
				state: "end",
				args: h.args,
				result: {
					status: "not_implemented",
					note: "skeleton — harness lands in phase 2",
				},
			}),
		);
		t = end;
	}

	at(t + 150, () =>
		emit({
			type: "delta",
			text: "**Verification plan**\n1. Reproduce the reported behavior on the live surface\n2. Locate the responsible code path\n3. Draft a reply grounded in what the harnesses observed — anything unverified stays flagged, not asserted\n\n_Skeleton response: harnesses are placeholders in this build._",
		}),
	);
	at(t + 250, () => emit({ type: "done" }));

	return () => timers.forEach(clearTimeout);
}
