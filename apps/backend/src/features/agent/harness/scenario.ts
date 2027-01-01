/**
 * Deterministic report → scenario mapping for the verification harnesses.
 *
 * The three scripted failure classes live in apps/fixture-demo ("Nimbus"):
 *   new-task-button  — Class A, reproducible (button hidden on mobile)
 *   task-persistence — Class B, NOT reproducible (storage works fine)
 *   due-sort         — Class C, partial (sort comparator reversed)
 *
 * Mapping is keyword-based and deterministic so validation runs are stable.
 * Reports matching nothing fall through to the generic `smoke` scenario
 * (page loads, console clean, main flows render).
 */

export type Scenario =
	| "new-task-button"
	| "task-persistence"
	| "due-sort"
	| "smoke";

const RULES: ReadonlyArray<{ scenario: Scenario; pattern: RegExp }> = [
	{
		scenario: "new-task-button",
		// "can't find the new task button", "add button missing on phone"…
		pattern:
			/(new[- ]?task|add[- ]?task|task button|button).*(missing|invisible|hidden|gone|can'?t|cannot|not visible|disappeared)|can'?t (see|find|click).*(button|new task)|button.*(mobile|phone|small screen|narrow)/i,
	},
	{
		scenario: "task-persistence",
		// "the app lost my tasks", "everything disappeared after restart"…
		pattern:
			/lost|deleted|disappeared|wiped|erased|gone missing|tasks are missing|missing tasks|my tasks|data (loss|was|is gone)|after (a )?reload|after restart|refresh/i,
	},
	{
		scenario: "due-sort",
		pattern: /sort|order|ordering|due|overdue|rank|arrange|date/i,
	},
];

/** Priority order matters: a report matching several rules resolves to the first hit. */
export function scenarioForReport(report: string): Scenario {
	for (const rule of RULES) {
		if (rule.pattern.test(report)) return rule.scenario;
	}
	return "smoke";
}
