import { readFileSync } from "node:fs";
import path from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { scenarioForReport, type Scenario } from "./scenario.js";

/**
 * Harness #2 — static code verification.
 *
 * Fast targeted greps over the fixture product's source. The harness reads
 * the code AS REPORTED — it locates the code path a report is about and
 * surfaces the exact lines, so the agent can state what the code does
 * without guessing. No browser, < 2s.
 */

export type ScanFinding = {
	file: string;
	line: number;
	snippet: string;
	relevance: string;
}

export type CodeScanResult = {
	scenario: Scenario;
	findings: ScanFinding[];
	verdict:
		| "suspect-rule-found"
		| "persistence-present"
		| "suspect-comparator-found"
		| "no-findings";
	durationMs: number;
}

const here = dirname(fileURLToPath(import.meta.url));
const FIXTURE_SRC = path.resolve(here, "../../../../../fixture-demo/src");

interface LineHit {
	line: number;
	snippet: string;
}

function grep(file: string, pattern: RegExp): LineHit[] {
	let raw: string;
	try {
		raw = readFileSync(path.join(FIXTURE_SRC, file), "utf8");
	} catch {
		return [];
	}
	return raw
		.split("\n")
		.map((snippet, i) => ({ snippet: snippet.trim(), line: i + 1 }))
		.filter((hit) => pattern.test(hit.snippet));
}

function scanNewTaskButton(): { findings: ScanFinding[]; verdict: CodeScanResult["verdict"] } {
	const media = grep("styles.css", /@media/).map((hit) => hit.line);
	const rule = grep("styles.css", /btn-new-task/);
	const hiding = grep("styles.css", /display:\s*none/);
	const findings: ScanFinding[] = [];
	for (const hit of rule) {
		findings.push({
			file: "apps/fixture-demo/src/styles.css",
			line: hit.line,
			snippet: hit.snippet,
			relevance: "the reported button is styled here",
		});
	}
	for (const hit of hiding) {
		findings.push({
			file: "apps/fixture-demo/src/styles.css",
			line: hit.line,
			snippet: hit.snippet,
			relevance: `display:none rule present ${media.length > 0 ? `inside a media query (line ${media[0]})` : ""} — hides the button under some viewports`,
		});
	}
	return { findings, verdict: findings.length > 0 ? "suspect-rule-found" : "no-findings" };
}

function scanPersistence(): { findings: ScanFinding[]; verdict: CodeScanResult["verdict"] } {
	const writes = grep("store.ts", /localStorage\.setItem/);
	const reads = grep("store.ts", /localStorage\.getItem/);
	const findings: ScanFinding[] = [
		...writes.map((hit) => ({
			file: "apps/fixture-demo/src/store.ts",
			line: hit.line,
			snippet: hit.snippet,
			relevance: "tasks ARE written to localStorage here",
		})),
		...reads.map((hit) => ({
			file: "apps/fixture-demo/src/store.ts",
			line: hit.line,
			snippet: hit.snippet,
			relevance: "tasks ARE read back from localStorage here",
		})),
	];
	return { findings, verdict: "persistence-present" };
}

function scanDueSort(): { findings: ScanFinding[]; verdict: CodeScanResult["verdict"] } {
	const comparator = grep("store.ts", /localeCompare|\.sort\(/);
	const findings: ScanFinding[] = comparator.map((hit) => ({
		file: "apps/fixture-demo/src/store.ts",
		line: hit.line,
		snippet: hit.snippet,
		relevance: hit.snippet.includes("b.due.localeCompare(a.due)")
			? "SUSPECT: reversed comparator (b before a) — sorts latest-due first, pushing overdue tasks to the bottom"
			: "sort logic nearby",
	}));
	const hasSuspect = findings.some((f) => f.relevance.startsWith("SUSPECT"));
	return { findings, verdict: hasSuspect ? "suspect-comparator-found" : "no-findings" };
}

export async function runCodeScan(report: string): Promise<CodeScanResult> {
	const started = Date.now();
	const scenario = scenarioForReport(report);
	let scanned: { findings: ScanFinding[]; verdict: CodeScanResult["verdict"] };
	switch (scenario) {
		case "new-task-button":
			scanned = scanNewTaskButton();
			break;
		case "task-persistence":
			scanned = scanPersistence();
			break;
		case "due-sort":
			scanned = scanDueSort();
			break;
		default:
			scanned = { findings: [], verdict: "no-findings" };
	}
	return { scenario, ...scanned, durationMs: Date.now() - started };
}
