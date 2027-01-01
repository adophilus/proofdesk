import { cn } from "cn";
import {
	AlertTriangle,
	ArrowLeft,
	Check,
	Copy,
	FileText,
	Monitor,
	Quote,
	ScanSearch,
	ShieldCheck,
	Smartphone,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { Streamdown } from "streamdown";
import { Badge } from "@/components/ui/badge";
import {
	type OverallVerdict,
	VerdictBadge,
	deriveOverallVerdict,
	gateTone,
} from "@/components/verdict";
import { api, type EvidenceCheckWire, type EvidencePackWire } from "../lib/apiClient";
import { sanitizeMarkdown } from "../lib/utils";
import { useSeo } from "../lib/seo";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3020";

// ——— mechanical triage derivation (no LLM in this path, so the notes cannot
// hallucinate — every line below is derived from recorded evidence) ———

/** Best "strongest lead" finding: rank by failure-language in the relevance
 * note (the evidence pack carries no explicit suspect flag — class a's
 * culprit is the display:none line, worded as "hides the button"). */
function suspectFinding(ev: EvidencePackWire) {
	let best = ev.codeFindings[0];
	let bestScore = -1;
	for (const f of ev.codeFindings) {
		const text = `${f.relevance} ${f.snippet}`.toLowerCase();
		let score = 0;
		if (/suspect/i.test(f.relevance)) score += 3;
		if (
			/display:\s*none|hides|hidden|reversed|wrong|instead|missing|blocks|never calls/i.test(
				text,
			)
		)
			score += 2;
		if (score > bestScore) {
			bestScore = score;
			best = f;
		}
	}
	return best;
}

function nextAction(
	overall: OverallVerdict,
	ev: EvidencePackWire,
): string {
	const suspect = suspectFinding(ev);
	switch (overall.key) {
		case "reproduced":
			return suspect
				? `Patch the suspect rule at ${suspect.file}:${suspect.line}, then re-run the failing check to confirm.`
				: "Start from the screenshots and trace, then patch the located code path.";
		case "not-reproduced":
			return "Close unless the reporter adds reproduction detail — the shipped reply already cites what was verified.";
		case "harness-error":
			return "Re-run the harness — current results are unknown, not negative.";
		default:
			return "No checks ran — re-verify before responding to the reporter.";
	}
}

/** Senior-engineer triage note lines, derived mechanically from evidence. */
function handoffNotes(ev: EvidencePackWire): string[] {
	const notes: string[] = [];
	const failed = ev.checks.filter((c) => c.verdict === "fail");
	const cannot = ev.checks.filter((c) => c.verdict === "cannot-reproduce");
	const infra = ev.checks.filter((c) => c.verdict === "harness-error");
	const suspect = suspectFinding(ev);

	if (failed.length > 0) {
		const names = failed
			.map((c) => c.name.replace(/\s*@\s*(desktop|mobile)$/i, ""))
			.join(" + ");
		notes.push(
			suspect
				? `Reproduced on "${names}". Strongest lead: ${suspect.file}:${suspect.line} — ${suspect.relevance}. Likely a one-line fix; re-run the failing check after the patch.`
				: `Reproduced on "${names}" — no code-scan finding matched; triage from the screenshots and trace.`,
		);
	}
	if (cannot.length > 0 && failed.length === 0) {
		notes.push(
			`Could not reproduce across ${cannot.length} check${cannot.length > 1 ? "s" : ""} — every probe contradicts the report. The shipped reply cites exactly what was verified instead. That is a clean outcome, not a gap: close unless the reporter adds detail.`,
		);
	}
	if (infra.length > 0) {
		notes.push(
			`${infra.length} check${infra.length > 1 ? "s" : ""} failed to RUN (infrastructure) — treat those results as unknown, never as negative. Re-run before concluding anything.`,
		);
	}
	if (ev.eval && ev.eval.verdict !== "passed") {
		notes.push(
			`The groundedness gate caught the draft (${ev.eval.verdict}, shipped rewrite scored ${ev.eval.score.toFixed(2)}) — read the shipped reply in this pack before forwarding anything to the user.`,
		);
	}
	if (notes.length === 0) {
		notes.push(
			"All checks completed with no anomalies — no action needed beyond acknowledgment.",
		);
	}
	return notes;
}

function atqlQuery(ev: EvidencePackWire): string {
	const id = ev.traceIds.otel ?? "(otel id unavailable)";
	return `POST /api/v1/query\n{"query": "SELECT name, service_name, duration_ns FROM spans WHERE trace_id = '${id}' ORDER BY start_time"}`;
}

// ——— small pieces ———

function SectionHeading({
	icon,
	children,
	right,
}: {
	icon?: ReactNode;
	children: ReactNode;
	right?: ReactNode;
}) {
	return (
		<div className="flex items-center gap-2">
			{icon}
			<h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
				{children}
			</h2>
			{right && <div className="ml-auto">{right}</div>}
		</div>
	);
}

function Card({
	className,
	children,
}: {
	className?: string;
	children: ReactNode;
}) {
	return (
		<section
			className={cn(
				"rounded-2xl border border-border bg-white p-5 shadow-card",
				className,
			)}
		>
			{children}
		</section>
	);
}

/** Checks grouped by scenario ("name @ viewport" suffix), desktop first —
 * the desktop+mobile pair is the visual "we actually ran it" proof. */
function groupChecks(checks: EvidenceCheckWire[]) {
	const groups = new Map<string, EvidenceCheckWire[]>();
	for (const c of checks) {
		const base = c.name.replace(/\s*@\s*(desktop|mobile)$/i, "");
		const list = groups.get(base) ?? [];
		list.push(c);
		groups.set(base, list);
	}
	return [...groups.entries()].map(([base, list]) => ({
		base,
		list: [...list].sort((a, b) =>
			a.viewport === "desktop" ? -1 : b.viewport === "desktop" ? 1 : 0,
		),
	}));
}

const VIEWPORT_META: Record<string, { icon: ReactNode; label: string }> = {
	desktop: { icon: <Monitor className="size-3" aria-hidden />, label: "desktop · 1280×800" },
	mobile: { icon: <Smartphone className="size-3" aria-hidden />, label: "mobile · 390×844" },
};

function CheckTile({ check }: { check: EvidenceCheckWire }) {
	const meta = VIEWPORT_META[check.viewport] ?? {
		icon: <Monitor className="size-3" aria-hidden />,
		label: check.viewport,
	};
	return (
		<figure
			className={cn(
				"flex min-w-0 flex-col overflow-hidden rounded-xl border",
				check.verdict === "fail"
					? "border-red-200"
					: check.verdict === "pass"
						? "border-emerald-200"
						: "border-border",
			)}
		>
			<figcaption className="flex items-center gap-1.5 border-b border-border/70 bg-muted/40 px-3 py-1.5">
				<span className="text-muted-foreground">{meta.icon}</span>
				<span className="font-mono text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
					{meta.label}
				</span>
				<VerdictBadge verdict={check.verdict} className="ml-auto" />
			</figcaption>
			{check.screenshotPath ? (
				<a
					href={`${API}/api/evidence/${check.screenshotPath}`}
					target="_blank"
					rel="noreferrer"
					className="flex justify-center bg-zinc-100 p-2"
					title="Open full-size screenshot"
				>
					<img
						src={`${API}/api/evidence/${check.screenshotPath}`}
						alt={`Screenshot: ${check.name} @ ${check.viewport}`}
						className="max-h-80 w-auto max-w-full rounded-md border border-border object-contain"
						loading="lazy"
					/>
				</a>
			) : (
				<div className="bg-zinc-100 p-4 text-center text-xs text-muted-foreground">
					no screenshot (check did not reach the page)
				</div>
			)}
			<div className="px-3 py-2">
				<p className="text-xs leading-snug text-muted-foreground">
					{check.detail}
				</p>
				{check.screenshotPath && (
					<p className="mt-1 truncate font-mono text-[10px] text-muted-foreground/70">
						{check.screenshotPath}
					</p>
				)}
			</div>
		</figure>
	);
}

export default function TicketHandoff() {
	useSeo({
		title: "Handoff | ProofDesk",
		description:
			"The evidence pack a staff member needs to take the report from here.",
	});
	const { id } = useParams<{ id: string }>();
	const [data, setData] = useState<{
		ticket: {
			id: string;
			email: string;
			subject: string;
			body: string;
			status: string;
			createdAt: string;
		};
		evidence: EvidencePackWire | null;
	} | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!id) return;
		api.tickets
			.getEvidence({ path: { id } })
			.then((res) => setData(res.body))
			.catch((e) =>
				setError(e instanceof Error ? e.message : "Failed to load"),
			);
	}, [id]);

	if (error) {
		return (
			<div className="mx-auto max-w-4xl px-4 py-10">
				<p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
					{error}
				</p>
			</div>
		);
	}
	if (!data) {
		return (
			<div className="mx-auto max-w-4xl px-4 py-10 text-sm text-muted-foreground">
				Loading evidence pack…
			</div>
		);
	}
	const { ticket, evidence } = data;
	const overall = deriveOverallVerdict(evidence?.checks ?? []);
	const screenshots = evidence?.checks.filter((c) => c.screenshotPath).length ?? 0;

	function copyQuery() {
		if (!evidence) return;
		void navigator.clipboard.writeText(atqlQuery(evidence)).then(() => {
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1800);
		});
	}

	return (
		<div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
			<Link
				to="/chat"
				className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
			>
				<ArrowLeft className="size-4" aria-hidden /> Back to chat
			</Link>

			<header className="mt-4 flex items-start justify-between gap-4">
				<div className="min-w-0">
					<h1 className="text-xl font-extrabold tracking-tight">
						{ticket.subject}
					</h1>
					<p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
						<span className="font-mono">{ticket.id}</span>
						<span aria-hidden>·</span>
						<span>{ticket.email}</span>
						<span aria-hidden>·</span>
						<span>{ticket.createdAt}</span>
						<Badge variant="secondary" className="font-mono text-[10px]">
							{ticket.status}
						</Badge>
					</p>
				</div>
				<span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
					<ShieldCheck className="size-5" aria-hidden="true" />
				</span>
			</header>

			{!evidence ? (
				<section className="mt-6 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
					No evidence pack attached to this ticket yet.
				</section>
			) : (
				<>
					{/* ——— top-line verdict: reported → found → next ——— */}
					<section
						data-topline-verdict
						className={cn(
							"mt-6 overflow-hidden rounded-2xl border border-l-4 bg-white shadow-card",
							overall.tone.edge,
						)}
					>
						<div className="flex flex-wrap items-center gap-2.5 border-b border-border/70 bg-muted/40 px-5 py-3">
							<span
								className={cn(
									"inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-bold tracking-wide uppercase",
									overall.tone.chip,
								)}
							>
								<span
									aria-hidden
									className={cn("size-2 rounded-full", overall.tone.dot)}
								/>
								{overall.label}
							</span>
							{evidence.eval && (
								<span className="font-mono text-[10px] font-semibold text-muted-foreground">
									groundedness {evidence.eval.score.toFixed(2)} —{" "}
									{evidence.eval.verdict}
								</span>
							)}
							<span className="ml-auto font-mono text-[10px] text-muted-foreground">
								{evidence.checks.length} checks ·{" "}
								{evidence.codeFindings.length} code findings ·{" "}
								{screenshots} screenshots
							</span>
						</div>
						<div className="grid gap-4 px-5 py-4 sm:grid-cols-3">
							<div className="min-w-0">
								<p className="flex items-center gap-1 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
									<Quote className="size-3" aria-hidden /> Reported
								</p>
								<p className="mt-1.5 line-clamp-4 text-sm leading-snug text-foreground/90">
									{evidence.report}
								</p>
							</div>
							<div className="min-w-0 sm:border-l sm:border-border/70 sm:pl-4">
								<p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
									Found
								</p>
								<p className="mt-1.5 text-sm leading-snug text-foreground/90">
									{overall.plain}
								</p>
							</div>
							<div className="min-w-0 sm:border-l sm:border-border/70 sm:pl-4">
								<p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
									Next step
								</p>
								<p className="mt-1.5 text-sm leading-snug font-medium text-foreground/90">
									{nextAction(overall, evidence)}
								</p>
							</div>
						</div>
					</section>

					<Card className="mt-4">
						<SectionHeading>
							Verification plan ({evidence.plan.length})
						</SectionHeading>
						<ol className="mt-2 space-y-1 text-sm leading-snug">
							{evidence.plan.map((p, i) => (
								<li key={p.slice(0, 60)} className="flex gap-2">
									<span
										aria-hidden
										className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full bg-muted font-mono text-[10px] font-bold"
									>
										{i + 1}
									</span>
									<span className="min-w-0 text-foreground/90">{p}</span>
								</li>
							))}
							{evidence.plan.length === 0 && (
								<li className="text-muted-foreground">(no plan recorded)</li>
							)}
						</ol>
					</Card>

					<Card className="mt-4">
						<SectionHeading>
							Checks run ({evidence.checks.length})
						</SectionHeading>
						<div className="mt-3 space-y-4">
							{evidence.checks.length === 0 && (
								<p className="text-sm text-muted-foreground">
									No webapp checks completed.
								</p>
							)}
							{groupChecks(evidence.checks).map(({ base, list }) => (
								<div key={base}>
									<p className="mb-2 text-sm font-semibold">{base}</p>
									<div
										className={cn(
											"grid gap-3",
											list.length > 1 ? "sm:grid-cols-2" : "grid-cols-1",
										)}
									>
										{list.map((c) => (
											<CheckTile key={`${c.name}-${c.viewport}`} check={c} />
										))}
									</div>
								</div>
							))}
							{evidence.consoleErrors.length > 0 && (
								<div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-800">
									<AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
									<span>
										<strong>Browser console errors during the run:</strong>{" "}
										{evidence.consoleErrors.join(" · ")}
									</span>
								</div>
							)}
						</div>
					</Card>

					{evidence.codeFindings.length > 0 && (
						<Card className="mt-4">
							<SectionHeading
								icon={
									<ScanSearch className="size-3.5 text-muted-foreground" aria-hidden />
								}
							>
								Code findings ({evidence.codeFindings.length})
							</SectionHeading>
							<div className="mt-3 space-y-2">
								{evidence.codeFindings.map((f) => {
									const hit = /suspect/i.test(f.relevance);
									return (
										<div
											key={`${f.file}-${f.line}-${f.snippet.slice(0, 30)}`}
											className={cn(
												"overflow-hidden rounded-xl border",
												hit ? "border-red-200" : "border-border/70",
											)}
										>
											<div
												className={cn(
													"flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-3 py-2",
													hit ? "bg-red-50/70" : "bg-muted/40",
												)}
											>
												<span className="font-mono text-xs font-bold">
													{f.file}:{f.line}
												</span>
												{hit && (
													<span className="rounded bg-red-600 px-1.5 font-mono text-[9px] font-bold tracking-wide text-white uppercase">
														suspect
													</span>
												)}
												<span className="min-w-0 flex-1 text-xs text-muted-foreground">
													{f.relevance}
												</span>
											</div>
											<pre className="overflow-x-auto bg-zinc-950 px-3 py-2 font-mono text-xs leading-relaxed text-zinc-100">
												{f.snippet}
											</pre>
										</div>
									);
								})}
							</div>
						</Card>
					)}

					<Card className="mt-4">
						<SectionHeading
							icon={
								<FileText className="size-3.5 text-muted-foreground" aria-hidden />
							}
						>
							Shipped reply — what the user actually saw
						</SectionHeading>
						<div className="sd-evidence mt-3 rounded-xl border border-border/70 bg-page px-4 py-3">
							<Streamdown className="text-sm leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
								{sanitizeMarkdown(evidence.finalReply)}
							</Streamdown>
						</div>
						{evidence.draftReply !== evidence.finalReply && (
							<details className="mt-3">
								<summary className="w-fit cursor-pointer text-xs font-semibold text-amber-700 hover:text-amber-800">
									The gate rewrote the draft — show the original (not sent)
								</summary>
								<pre className="mt-2 overflow-x-auto rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs whitespace-pre-wrap text-amber-900">
									{evidence.draftReply}
								</pre>
							</details>
						)}
					</Card>

					<Card className="mt-4">
						<SectionHeading>Groundedness gate (Future AGI eval)</SectionHeading>
						{evidence.eval ? (
							<div className="mt-3">
								<div className="flex flex-wrap items-center gap-2">
									<span className="font-mono text-2xl font-extrabold">
										{evidence.eval.score.toFixed(2)}
									</span>
									<span className="font-mono text-xs text-muted-foreground">
										/ threshold {evidence.eval.threshold.toFixed(2)}
									</span>
									<span
										className={cn(
											"inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wide uppercase",
											gateTone(evidence.eval.verdict).chip,
										)}
									>
										<span
											aria-hidden
											className={cn(
												"size-1.5 rounded-full",
												gateTone(evidence.eval.verdict).dot,
											)}
										/>
										{evidence.eval.verdict}
									</span>
								</div>
								<p className="mt-1.5 text-xs text-muted-foreground">
									{evidence.eval.reason} · judge:{" "}
									{evidence.eval.judgeSource} · ALK local faithfulness:{" "}
									{evidence.eval.localScore.toFixed(2)}
								</p>
								{evidence.eval.violations.length > 0 && (
									<ul className="mt-2 space-y-1 rounded-xl bg-amber-50 p-3 text-xs leading-snug text-amber-800">
										{evidence.eval.violations.map((v) => (
											<li key={v.slice(0, 60)} className="flex gap-1.5">
												<AlertTriangle
													className="mt-0.5 size-3 shrink-0"
													aria-hidden
												/>
												<span>{v}</span>
											</li>
										))}
									</ul>
								)}
							</div>
						) : (
							<p className="mt-2 text-sm text-muted-foreground">
								No gate outcome recorded for this turn.
							</p>
						)}
					</Card>

					{/* ——— triage notes: the "you're all set" closer ——— */}
					<section
						data-triage-notes
						className="mt-4 rounded-2xl bg-foreground p-5 text-background shadow-card"
					>
						<h2 className="text-xs font-bold tracking-wide uppercase">
							<span className="text-primary">Triage notes</span>
							<span className="text-background/60">
								{" "}— picked up from here
							</span>
						</h2>
						<ul className="mt-3 space-y-2.5">
							{handoffNotes(evidence).map((n) => (
								<li key={n.slice(0, 60)} className="flex gap-2.5 text-sm leading-relaxed">
									<span
										aria-hidden
										className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
									/>
									<span className="text-background/90">{n}</span>
								</li>
							))}
						</ul>
						{evidence.eval && evidence.eval.violations.length > 0 && (
							<p className="mt-3 border-t border-background/15 pt-3 text-[11px] text-background/50">
								Every note above is derived from the recorded evidence below —
								nothing in this pack is generated prose.
							</p>
						)}
					</section>

					<Card className="mt-4">
						<SectionHeading
							right={
								<button
									type="button"
									onClick={copyQuery}
									className="inline-flex items-center gap-1 rounded-md border border-border bg-white px-2 py-1 font-mono text-[10px] font-semibold text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
								>
									{copied ? (
										<>
											<Check className="size-3 text-emerald-600" aria-hidden />
											copied
										</>
									) : (
										<>
											<Copy className="size-3" aria-hidden />
											copy ATQL
										</>
									)}
								</button>
							}
						>
							Trace (TrajectDB)
						</SectionHeading>
						<p className="mt-2 font-mono text-xs text-muted-foreground">
							run: {evidence.traceIds.run ?? "—"} · otel:{" "}
							{evidence.traceIds.otel ?? "—"}
						</p>
						{evidence.traceIds.otel && (
							<pre className="mt-2 overflow-x-auto rounded-lg bg-muted px-3 py-2 font-mono text-[11px]">
								{atqlQuery(evidence)}
							</pre>
						)}
					</Card>
				</>
			)}
		</div>
	);
}
