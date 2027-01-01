import { cn } from "cn";
import {
	BadgeCheck,
	ListChecks,
	Monitor,
	MonitorSmartphone,
	ScanSearch,
	Smartphone,
} from "lucide-react";
import { Component, type ReactNode } from "react";
import { VerdictBadge, deriveOverallVerdict } from "@/components/verdict";
import { Spinner } from "@/components/ui/spinner";
import type { DoneEval, Part, ToolPart } from "./types";
import { toolLabel } from "./types";

// ——— tool events → verification activity cards ———
// The live demo's centerpiece: judges must SEE the agent verifying. Each
// harness lands as a card with a running state and a structured, honest
// result (verdict chips, findings, the gate stamp). Raw JSON stays one
// collapsed click away — transparency without noise.

type ToolShape = "plan" | "webapp" | "codescan" | "eval" | "generic";

function shapeOf(name: string): ToolShape {
	if (name === "plan_checks") return "plan";
	if (name === "run_webapp_check") return "webapp";
	if (name === "run_code_scan") return "codescan";
	if (name === "groundedness_eval") return "eval";
	return "generic";
}

const RUNNING_COPY: Record<string, { title: string; sub: string }> = {
	plan_checks: {
		title: "Drafting verification checks…",
		sub: "what would prove or refute this report",
	},
	run_webapp_check: {
		title: "Reproducing on the live product…",
		sub: "headless Chromium · desktop 1280×800 + mobile 390×844",
	},
	run_code_scan: {
		title: "Scanning the product source…",
		sub: "locating the code path behind the report",
	},
};

/** Harness result shapes (mirror backend harness types — read-only view). */
interface CheckView {
	name: string;
	viewport: string;
	verdict: string;
	detail: string;
}

function isCheckArray(v: unknown): v is CheckView[] {
	return (
		Array.isArray(v) &&
		v.every(
			(c) =>
				typeof c === "object" &&
				c !== null &&
				typeof (c as CheckView).verdict === "string",
		)
	);
}

function ViewportIcon({ viewport }: { viewport: string }) {
	const Icon = viewport === "mobile" ? Smartphone : Monitor;
	return <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />;
}

function CardShell({
	kind,
	state,
	tile,
	title,
	right,
	children,
}: {
	kind: ToolShape;
	state: "running" | "done";
	tile: ReactNode;
	title: ReactNode;
	right?: ReactNode;
	children?: ReactNode;
}) {
	return (
		<div
			data-tool-card
			data-tool-state={state}
			data-tool-kind={kind === "webapp" || kind === "codescan" ? "harness" : kind}
			className="my-1 max-w-full animate-in fade-in slide-in-from-bottom-1 rounded-xl border border-border bg-card shadow-xs duration-300 motion-reduce:animate-none"
		>
			<div className="flex flex-wrap items-center gap-2 px-2.5 pt-2.5 pb-1">
				{tile}
				<div className="min-w-0 flex-1">
					<div className="truncate text-xs font-bold text-foreground">
						{title}
					</div>
				</div>
				{right}
			</div>
			{children && <div className="px-2.5 pb-2.5">{children}</div>}
		</div>
	);
}

function RunningCard({ part }: { part: ToolPart }) {
	const copy = RUNNING_COPY[part.name] ?? {
		title: `${toolLabel(part.name)}…`,
		sub: "",
	};
	return (
		<CardShell
			kind={shapeOf(part.name)}
			state="running"
			tile={
				<span
					aria-hidden="true"
					className="grid size-7 shrink-0 place-items-center rounded-lg bg-sky-100 text-sky-700"
				>
					<Spinner className="size-3.5" />
				</span>
			}
			title={<span className="shimmer">{copy.title}</span>}
		>
			{copy.sub && (
				<p className="text-[11px] text-muted-foreground">{copy.sub}</p>
			)}
		</CardShell>
	);
}

function RawOutput({ part }: { part: ToolPart }) {
	return (
		<details className="mt-2">
			<summary className="w-fit cursor-pointer text-[10px] font-semibold tracking-wide text-muted-foreground uppercase select-none hover:text-foreground">
				Raw tool output
			</summary>
			<pre className="mt-1 max-h-44 overflow-auto rounded-lg bg-muted/60 p-2 font-mono text-[10px] text-muted-foreground">
				{JSON.stringify({ args: part.args, result: part.result }, null, 2)}
			</pre>
		</details>
	);
}

const TOOL_ICONS: Record<ToolShape, ReactNode> = {
	plan: <ListChecks className="size-3.5" aria-hidden="true" />,
	webapp: <MonitorSmartphone className="size-3.5" aria-hidden="true" />,
	codescan: <ScanSearch className="size-3.5" aria-hidden="true" />,
	eval: <BadgeCheck className="size-3.5" aria-hidden="true" />,
	generic: <ListChecks className="size-3.5" aria-hidden="true" />,
};

function PlanCard({ part }: { part: ToolPart }) {
	const result = (part.result ?? {}) as {
		status?: string;
		plan?: unknown;
		nextStep?: string;
	};
	const plan = Array.isArray(result.plan)
		? result.plan.filter((c) => typeof c === "string")
		: [];
	if (result.status !== "planned" || plan.length === 0) {
		return (
			<CardShell
				kind="plan"
				state="done"
				tile={<Tile tone="fail">{TOOL_ICONS.plan}</Tile>}
				title="Verification plan"
			>
				<p className="text-[11px] text-red-700">
					No checks drafted — the agent was asked to draft 2–4 named checks
					first.
				</p>
				<RawOutput part={part} />
			</CardShell>
		);
	}
	return (
		<CardShell
			kind="plan"
			state="done"
			tile={<Tile tone="sky">{TOOL_ICONS.plan}</Tile>}
			title="Verification plan"
			right={
				<span className="font-mono text-[10px] font-semibold text-muted-foreground">
					{plan.length} checks
				</span>
			}
		>
			<ol className="mt-0.5 space-y-1 text-[11px] leading-snug text-muted-foreground">
				{plan.map((c, i) => (
					<li key={c.slice(0, 60)} className="flex gap-2">
						<span
							aria-hidden="true"
							className="mt-px grid size-4 shrink-0 place-items-center rounded-full bg-muted font-mono text-[9px] font-bold text-foreground"
						>
							{i + 1}
						</span>
						<span className="min-w-0">{c}</span>
					</li>
				))}
			</ol>
			<RawOutput part={part} />
		</CardShell>
	);
}

function Tile({
	tone,
	children,
}: {
	tone: "sky" | "pass" | "fail" | "amber" | "zinc";
	children: ReactNode;
}) {
	const tones: Record<string, string> = {
		sky: "bg-sky-100 text-sky-700",
		pass: "bg-emerald-100 text-emerald-700",
		fail: "bg-red-100 text-red-700",
		amber: "bg-amber-100 text-amber-700",
		zinc: "bg-zinc-200 text-zinc-600",
	};
	return (
		<span
			aria-hidden="true"
			className={cn(
				"grid size-7 shrink-0 place-items-center rounded-lg",
				tones[tone],
			)}
		>
			{children}
		</span>
	);
}

function WebappCard({ part }: { part: ToolPart }) {
	const result = (part.result ?? {}) as {
		scenario?: string;
		checks?: unknown;
		consoleErrors?: unknown;
		durationMs?: number;
	};
	const checks = isCheckArray(result.checks) ? result.checks : [];
	const fails = checks.filter((c) => c.verdict === "fail").length;
	const tone = checks.some((c) => c.verdict === "fail")
		? "fail"
		: checks.every((c) => c.verdict === "pass")
			? "pass"
			: checks.some((c) => c.verdict === "harness-error")
				? "zinc"
				: "amber";
	const errors = Array.isArray(result.consoleErrors)
		? result.consoleErrors.filter((e) => typeof e === "string")
		: [];
	return (
		<CardShell
			kind="webapp"
			state="done"
			tile={<Tile tone={tone}>{TOOL_ICONS.webapp}</Tile>}
			title={
				<>
					Live reproduction
					{result.scenario && (
						<span className="font-normal text-muted-foreground">
							{" "}
							· {result.scenario}
						</span>
					)}
				</>
			}
			right={
				<span className="font-mono text-[10px] font-semibold text-muted-foreground">
					{result.durationMs ? `${(result.durationMs / 1000).toFixed(1)}s` : null}
					{checks.length > 0 &&
						` · ${fails > 0 ? `${fails} failed` : "all clear"}`}
				</span>
			}
		>
			{checks.length > 0 ? (
				<div className="mt-0.5 space-y-1.5">
					{checks.map((c) => (
						<div
							key={`${c.name}-${c.viewport}-${c.verdict}`}
							className="flex items-start gap-2 rounded-lg bg-muted/40 px-2.5 py-1.5"
						>
							<ViewportIcon viewport={c.viewport} />
							<div className="min-w-0 flex-1">
								<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
									<span className="text-xs font-semibold">{c.name}</span>
									<VerdictBadge verdict={c.verdict} />
								</div>
								<p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
									{c.detail}
								</p>
							</div>
						</div>
					))}
				</div>
			) : (
				<p className="mt-0.5 text-[11px] text-zinc-600">
					Check could not run — infrastructure error, results unknown.
				</p>
			)}
			{errors.length > 0 && (
				<p className="mt-1.5 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
					{errors.length} browser console error{errors.length > 1 ? "s" : ""}{" "}
					during the run
				</p>
			)}
			<RawOutput part={part} />
		</CardShell>
	);
}

function CodeScanCard({ part }: { part: ToolPart }) {
	const result = (part.result ?? {}) as {
		scenario?: string;
		verdict?: string;
		findings?: unknown;
	};
	const findings = (Array.isArray(result.findings) ? result.findings : []).filter(
		(f) =>
			typeof f === "object" &&
			f !== null &&
			typeof (f as { file?: unknown }).file === "string",
	) as Array<{ file: string; line: number; snippet: string; relevance: string }>;
	const suspect = /suspect/i.test(result.verdict ?? "");
	const tone = suspect ? "fail" : findings.length > 0 ? "amber" : "pass";
	const chip = suspect
		? { text: "suspect rule found", cls: "bg-red-50 text-red-700 border-red-200" }
		: /persistence-present|present/i.test(result.verdict ?? "")
			? {
					text: "path verified",
					cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
				}
			: {
					text: result.verdict ?? "scanned",
					cls: "bg-muted text-muted-foreground border-border",
				};
	return (
		<CardShell
			kind="codescan"
			state="done"
			tile={<Tile tone={tone === "amber" ? "zinc" : tone}>{TOOL_ICONS.codescan}</Tile>}
			title={
				<>
					Code scan
					{result.scenario && (
						<span className="font-normal text-muted-foreground">
							{" "}
							· {result.scenario}
						</span>
					)}
				</>
			}
			right={
				<span
					className={cn(
						"inline-flex h-5 items-center rounded-full border px-2 font-mono text-[10px] font-semibold tracking-wide uppercase",
						chip.cls,
					)}
				>
					{chip.text}
				</span>
			}
		>
			{findings.length > 0 && (
				<div className="mt-0.5 space-y-1.5">
					{findings.map((f) => {
						const hit = /suspect/i.test(f.relevance);
						return (
							<div
								key={`${f.file}-${f.line}-${f.snippet.slice(0, 40)}`}
								className={cn(
									"overflow-hidden rounded-lg border",
									hit ? "border-red-200" : "border-border/70",
								)}
							>
								<div
									className={cn(
										"flex flex-wrap items-center gap-x-2 px-2.5 py-1.5",
										hit ? "bg-red-50/70" : "bg-muted/40",
									)}
								>
									<span className="font-mono text-[11px] font-bold">
										{f.file}:{f.line}
									</span>
									{hit && (
										<span className="rounded bg-red-600 px-1 font-mono text-[9px] font-bold text-white">
											SUSPECT
										</span>
									)}
									<span className="min-w-0 flex-1 text-[11px] text-muted-foreground">
										{f.relevance}
									</span>
								</div>
								<pre className="overflow-x-auto bg-zinc-950 px-2.5 py-1.5 font-mono text-[11px] leading-snug text-zinc-100">
									{f.snippet}
								</pre>
							</div>
						);
					})}
				</div>
			)}
			<RawOutput part={part} />
		</CardShell>
	);
}

function EvalCard({ part }: { part: ToolPart }) {
	const result = (part.result ?? {}) as Partial<DoneEval>;
	const verdict = result.verdict ?? "unknown";
	const tone = verdict === "passed" ? "pass" : verdict === "refused" ? "fail" : "amber";
	const stamp =
		verdict === "passed"
			? "shipped as drafted"
			: verdict === "regenerated"
				? "grounded rewrite shipped"
				: verdict === "refused"
					? "evidence-only refusal shipped"
					: verdict;
	return (
		<CardShell
			kind="eval"
			state="done"
			tile={<Tile tone={tone}>{TOOL_ICONS.eval}</Tile>}
			title="Groundedness gate — Future AGI eval"
			right={
				<span
					className={cn(
						"inline-flex h-5 items-center gap-1.5 rounded-full border px-2 font-mono text-[10px] font-semibold tracking-wide uppercase",
						verdict === "passed"
							? "border-emerald-200 bg-emerald-50 text-emerald-700"
							: verdict === "refused"
								? "border-red-200 bg-red-50 text-red-700"
								: "border-amber-200 bg-amber-50 text-amber-700",
					)}
				>
					<span
						aria-hidden="true"
						className={cn(
							"size-1.5 rounded-full",
							verdict === "passed"
								? "bg-emerald-500"
								: verdict === "refused"
									? "bg-red-500"
									: "bg-amber-500",
						)}
					/>
					{stamp}
				</span>
			}
		>
			<p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
				<span className="font-mono font-bold text-foreground">
					{typeof result.score === "number" ? result.score.toFixed(2) : "—"}
				</span>{" "}
				groundedness
				{typeof result.threshold === "number" &&
					` · threshold ${result.threshold.toFixed(2)}`}
				{result.reason && ` — ${result.reason}`}
			</p>
			<RawOutput part={part} />
		</CardShell>
	);
}

function GenericCard({ part }: { part: ToolPart }) {
	return (
		<CardShell
			kind="generic"
			state="done"
			tile={<Tile tone="zinc">{TOOL_ICONS.generic}</Tile>}
			title={toolLabel(part.name)}
		>
			<RawOutput part={part} />
		</CardShell>
	);
}

/** Bubble render errors instead of blanking the app. */
class ToolCardBoundary extends Component<{ part: ToolPart }> {
	state = { err: null as Error | null };
	static getDerivedStateFromError(err: Error) {
		return { err };
	}
	componentDidCatch(err: Error) {
		console.error("[Agent] ToolCard crashed:", err);
	}
	render() {
		if (this.state.err) {
			return (
				<div className="my-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
					Tool card failed to render (see console).
				</div>
			);
		}
		const part = this.props.part;
		if (part.state === "start") return <RunningCard part={part} />;
		const shape = shapeOf(part.name);
		if (shape === "plan") return <PlanCard part={part} />;
		if (shape === "webapp") return <WebappCard part={part} />;
		if (shape === "codescan") return <CodeScanCard part={part} />;
		if (shape === "eval") return <EvalCard part={part} />;
		return <GenericCard part={part} />;
	}
}

export function ToolCard({ part }: { part: ToolPart }) {
	return <ToolCardBoundary part={part} />;
}

// ——— turn verdict (the shipped reply reads as a verdict) ———

export interface TurnVerdict {
	overall: ReturnType<typeof deriveOverallVerdict>;
	checksRun: number;
	findings: number;
}

/** Mechanical read of the turn's harness results — no parsing of prose. */
export function deriveTurnVerdict(parts: Part[]): TurnVerdict | null {
	const checks: CheckView[] = [];
	let findings = 0;
	for (const p of parts) {
		if (p.kind !== "tool" || p.state !== "end") continue;
		const result = (p.result ?? {}) as { checks?: unknown; findings?: unknown };
		if (isCheckArray(result.checks)) checks.push(...result.checks);
		if (Array.isArray(result.findings)) findings += result.findings.length;
	}
	if (checks.length === 0 && findings === 0) return null;
	return {
		overall: deriveOverallVerdict(checks),
		checksRun: checks.length,
		findings,
	};
}

/** One-line groundedness stamp for the frame header / handoff bar. */
export function gateStamp(evalInfo: DoneEval | null | undefined): string | null {
	if (!evalInfo) return null;
	const score = evalInfo.score.toFixed(2);
	if (evalInfo.verdict === "passed") return `groundedness ${score} — shipped`;
	if (evalInfo.verdict === "regenerated")
		return `groundedness ${score} — regenerated, grounded rewrite shipped`;
	if (evalInfo.verdict === "refused")
		return `groundedness ${score} — refused, evidence-only reply shipped`;
	return `groundedness ${score} — ${evalInfo.verdict}`;
}
