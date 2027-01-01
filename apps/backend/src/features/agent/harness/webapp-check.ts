import { mkdir } from "node:fs/promises";
import path, { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { type Browser, chromium, type Page } from "playwright";
import { type Scenario, scenarioForReport } from "./scenario.js";

/**
 * Harness #1 — webapp reproduction.
 *
 * Drives the live fixture product (apps/fixture-demo, "Nimbus") with a real
 * headless browser: desktop + mobile viewports, scenario steps derived from
 * the user's report, per-viewport screenshots + verdicts + console errors.
 * The harness knows NOTHING about fixture internals — it drives the UI like
 * a user (plus read-only DOM/localStorage probes for verdicts).
 */

export type Verdict = "pass" | "fail" | "cannot-reproduce" | "harness-error";

export type CheckResult = {
	name: string;
	viewport: "desktop" | "mobile";
	verdict: Verdict;
	screenshotPath: string | null;
	detail: string;
};

export type WebappCheckResult = {
	scenario: Scenario;
	target: string;
	checks: CheckResult[];
	consoleErrors: string[];
	durationMs: number;
};

const VIEWPORT_LIST: ReadonlyArray<{
	name: "desktop" | "mobile";
	width: number;
	height: number;
}> = [
	{ name: "desktop", width: 1280, height: 800 },
	{ name: "mobile", width: 390, height: 844 },
];

const FIXTURE_URL = process.env.FIXTURE_URL?.trim() || "http://localhost:3022";
const here = dirname(fileURLToPath(import.meta.url));
const EVIDENCE_ROOT = path.resolve(here, "../../../../data/evidence");
const NAV_TIMEOUT_MS = 10_000;

/** Probe helpers — read-only verdicts over the live page. */
const probes = {
	async buttonVisible(
		page: Page,
	): Promise<{ verdict: Verdict; detail: string }> {
		const btn = page.locator("#btn-new-task");
		const visible = await btn.isVisible();
		return visible
			? { verdict: "pass", detail: "'＋ New task' button is visible" }
			: {
					verdict: "fail",
					detail: "'＋ New task' button is NOT visible (report reproduced)",
				};
	},

	async persistence(
		page: Page,
		turnId: string,
	): Promise<{ verdict: Verdict; detail: string }> {
		// read the board before and after a hard reload; seeds are written to
		// localStorage on first visit, so survival across reload is the claim
		const before = await page.locator(".task").count();
		if (before === 0) {
			return {
				verdict: "cannot-reproduce",
				detail: "board is empty; nothing to lose",
			};
		}
		const firstTitle = await page.locator(".task .title").first().textContent();
		await page.reload({ waitUntil: "networkidle" });
		const after = await page.locator(".task").count();
		const persisted = await page.evaluate(
			(key) => localStorage.getItem(key),
			"nimbus.tasks.v1",
		);
		const kept = persisted?.includes(String(firstTitle)) ?? false;
		return kept && after >= before
			? {
					verdict: "cannot-reproduce",
					detail: `persisted across reload: ${after}/${before} tasks kept, storage intact (probe ${turnId})`,
				}
			: {
					verdict: "fail",
					detail: `tasks did NOT survive reload (${after}/${before} kept)`,
				};
	},

	async dueSort(page: Page): Promise<{ verdict: Verdict; detail: string }> {
		await page.locator("#sort-select").selectOption("due");
		const titles = await page.locator(".task").evaluateAll((rows) =>
			rows.map((r) => {
				const el = r as unknown as {
					dataset: Record<string, string | undefined>;
				};
				return { title: el.dataset.title ?? "", due: el.dataset.due ?? "" };
			}),
		);
		if (titles.length < 2) {
			return {
				verdict: "cannot-reproduce",
				detail: "not enough tasks to observe sort order",
			};
		}
		const today = new Date().toISOString().slice(0, 10);
		const firstOverdue = titles.findIndex((t) => t.due < today);
		const orderDesc = [...titles].sort((a, b) => b.due.localeCompare(a.due));
		// expected (correct) behavior: soonest/overdue due dates FIRST
		const expected = [...titles].sort((a, b) => a.due.localeCompare(b.due));
		const expectedFirst = expected[0]?.title ?? "";
		const renderedFirst = titles[0]?.title ?? "";
		const renderedWrong = renderedFirst !== expectedFirst;
		const sawDescOrder = JSON.stringify(titles) === JSON.stringify(orderDesc);
		const headline = `overdue-first position: ${firstOverdue >= 0 ? `#${firstOverdue + 1}` : "none overdue"}`;
		if (renderedWrong && sawDescOrder) {
			return {
				verdict: "fail",
				detail: `due-date sort renders NEWEST-due first (reversed comparator). ${headline}; expected order starts '${expectedFirst}', got '${renderedFirst}'`,
			};
		}
		return {
			verdict: "pass",
			detail: `due-date sort looks correct. ${headline}`,
		};
	},

	async smoke(page: Page): Promise<{ verdict: Verdict; detail: string }> {
		const brand = await page.locator(".brand").textContent();
		const tasks = await page.locator(".task").count();
		const ok = Boolean(brand?.includes("Nimbus")) && tasks >= 1;
		return ok
			? {
					verdict: "pass",
					detail: `page renders (${tasks} tasks on the board), no setup errors`,
				}
			: { verdict: "fail", detail: "page did not render its main flows" };
	},
};

const SCENARIO_PROBES: Record<
	"new-task-button" | "task-persistence" | "due-sort" | "smoke",
	(page: Page, turnId: string) => Promise<{ verdict: Verdict; detail: string }>
> = {
	"new-task-button": probes.buttonVisible,
	"task-persistence": probes.persistence,
	"due-sort": probes.dueSort,
	smoke: probes.smoke,
};

export async function runWebappCheck(
	report: string,
	turnId: string,
): Promise<WebappCheckResult> {
	const started = Date.now();
	const scenario = scenarioForReport(report);
	const evidenceDir = path.join(EVIDENCE_ROOT, turnId);
	await mkdir(evidenceDir, { recursive: true });

	const checks: CheckResult[] = [];
	const consoleErrors: string[] = [];
	let browser: Browser | null = null;

	try {
		browser = await chromium.launch({ headless: true });
		for (const vp of VIEWPORT_LIST) {
			const viewportName = vp.name;
			const context = await browser.newContext({
				viewport: { width: vp.width, height: vp.height },
			});
			const page = await context.newPage();
			page.on("console", (msg) => {
				if (msg.type() === "error")
					consoleErrors.push(`[${viewportName}] ${msg.text()}`);
			});
			page.on("pageerror", (err) =>
				consoleErrors.push(`[${viewportName}] pageerror: ${err.message}`),
			);

			try {
				await page.goto(FIXTURE_URL, {
					waitUntil: "networkidle",
					timeout: NAV_TIMEOUT_MS,
				});
				const probe = await SCENARIO_PROBES[scenario](page, turnId);
				const file = `${scenario}-${viewportName}.png`;
				await page.screenshot({
					path: path.join(evidenceDir, file),
					fullPage: true,
				});
				checks.push({
					name: `${scenario} @ ${viewportName}`,
					viewport: viewportName,
					verdict: probe.verdict,
					// wire path: {turnId}/{file} — served by GET /api/evidence/:turnId/:file
					screenshotPath: `${turnId}/${file}`,
					detail: probe.detail,
				});
			} catch (err) {
				checks.push({
					name: `${scenario} @ ${viewportName}`,
					viewport: viewportName,
					verdict: "harness-error",
					screenshotPath: null,
					detail: `harness could not complete: ${err instanceof Error ? err.message : String(err)}`,
				});
			} finally {
				await context.close();
			}
		}
	} catch (err) {
		// browser-level failure (launch, install, target down before any context)
		checks.push({
			name: `${scenario} @ both viewports`,
			viewport: "desktop",
			verdict: "harness-error",
			screenshotPath: null,
			detail: `browser/target failure: ${err instanceof Error ? err.message : String(err)}`,
		});
	} finally {
		await browser?.close().catch(() => {});
	}

	return {
		scenario,
		target: FIXTURE_URL,
		checks,
		consoleErrors,
		durationMs: Date.now() - started,
	};
}
