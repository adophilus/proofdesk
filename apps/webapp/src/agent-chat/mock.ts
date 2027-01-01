// ponytail: dev-only mock of the agent SSE stream so the chat can be demoed
// before the backend exists. Enable with VITE_AGENT_MOCK=1 (flagged in the
// UI). Shapes mirror the real harness tools so the same cards render.
import type { AgentChatEvent } from "./types";

/** True when the dev mock flag is on. */
export const AGENT_MOCK: boolean = import.meta.env.VITE_AGENT_MOCK === "1";

/** Scripted event stream — mirrors the real verification pipeline. */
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

	const plan = [
		"new-task-render: open the board in desktop and mobile viewports and check whether the button is visible",
		"code-path-scan: locate where the button is rendered and look for responsive/conditional logic",
	];
	const tools: Array<{
		name: string;
		args: unknown;
		result: unknown;
	}> = [
		{
			name: "plan_checks",
			args: { report: message.slice(0, 120), checks: plan },
			result: {
				status: "planned",
				plan,
				nextStep: "now run run_webapp_check with the user's report, then run_code_scan",
			},
		},
		{
			name: "run_webapp_check",
			args: { report: message },
			result: {
				scenario: "new-task-button",
				target: "http://localhost:3022",
				checks: [
					{
						name: "new-task-button @ desktop",
						viewport: "desktop",
						verdict: "pass",
						screenshotPath: null,
						detail: "'＋ New task' button is visible",
					},
					{
						name: "new-task-button @ mobile",
						viewport: "mobile",
						verdict: "fail",
						screenshotPath: null,
						detail: "'＋ New task' button is NOT visible (report reproduced)",
					},
				],
				consoleErrors: [],
				durationMs: 2400,
			},
		},
		{
			name: "run_code_scan",
			args: { report: message },
			result: {
				scenario: "new-task-button",
				findings: [
					{
						file: "apps/fixture-demo/src/styles.css",
						line: 145,
						snippet: "display: none;",
						relevance:
							"SUSPECT: display:none inside a mobile media query — hides the button under narrow viewports",
					},
				],
				verdict: "suspect-comparator-found",
				durationMs: 120,
			},
		},
	];
	let t = 400;
	for (const h of tools) {
		at(t, () =>
			emit({ type: "tool", name: h.name, state: "start", args: h.args }),
		);
		const end = t + 700;
		at(end, () =>
			emit({
				type: "tool",
				name: h.name,
				state: "end",
				ok: true,
				args: h.args,
				result: h.result,
			}),
		);
		t = end;
	}

	at(t + 100, () =>
		emit({
			type: "delta",
			text: "**Verification plan**\n1. Reproduce the reported behavior on the live surface\n2. Locate the responsible code path\n3. Draft a reply grounded in what the harnesses observed — anything unverified stays flagged, not asserted",
		}),
	);
	at(t + 400, () =>
		emit({
			type: "tool",
			name: "groundedness_eval",
			state: "end",
			ok: false,
			result: {
				evalName: "groundedness",
				score: 1,
				threshold: 0.8,
				verdict: "passed",
				reason: "draft grounded (1.00 ≥ 0.8)",
				localScore: 0,
				judgeSource: "mock",
				violations: [],
			},
		}),
	);
	at(t + 500, () =>
		emit({ type: "done", traceId: "trace_mock", turnId: "turn_mock" }),
	);

	return () => timers.forEach(clearTimeout);
}
