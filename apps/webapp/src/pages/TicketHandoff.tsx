import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { api, type EvidencePackWire } from "../lib/apiClient";
import { useSeo } from "../lib/seo";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3020";

const VERDICT_STYLE: Record<string, string> = {
	pass: "bg-emerald-100 text-emerald-800",
	fail: "bg-red-100 text-red-800",
	"cannot-reproduce": "bg-amber-100 text-amber-800",
	"harness-error": "bg-zinc-200 text-zinc-700",
};

const VERDICT_LABEL: Record<string, string> = {
	pass: "PASS",
	fail: "REPRODUCED",
	"cannot-reproduce": "COULD NOT REPRODUCE",
	"harness-error": "HARNESS ERROR",
};

function VerdictBadge({ verdict }: { verdict: string }) {
	return (
		<Badge
			className={`${VERDICT_STYLE[verdict] ?? "bg-muted text-foreground"} border-0 font-mono text-[10px]`}
		>
			{VERDICT_LABEL[verdict] ?? verdict.toUpperCase()}
		</Badge>
	);
}

/** Recommended next action, derived mechanically from the verdicts — no LLM
 * in this path, so the handoff note itself cannot hallucinate. */
function handoffNotes(ev: EvidencePackWire): string[] {
	const notes: string[] = [];
	const failed = ev.checks.filter((c) => c.verdict === "fail");
	const repro = new Set(failed.map((c) => c.name));
	if (repro.size > 0) {
		for (const name of repro) {
			const findings = ev.codeFindings.filter((f) =>
				// heuristic: findings for the same scenario usually share keywords
				name
					.toLowerCase()
					.split("-")
					.some(
						(w) => f.file.includes(w) || f.relevance.toLowerCase().includes(w),
					),
			);
			const f = findings[0];
			if (f) {
				notes.push(
					`Reproduced on "${name}" — likely ${f.file}:${f.line} (${f.relevance}). Screenshot attached; one-line fix likely.`,
				);
			} else {
				notes.push(
					`Reproduced on "${name}" — no code-scan finding matched; check the screenshots and trace before fixing.`,
				);
			}
		}
	}
	const cannot = ev.checks.filter((c) => c.verdict === "cannot-reproduce");
	if (cannot.length > 0 && repro.size === 0) {
		notes.push(
			"Could not reproduce: every automated check contradicts the report. Reply sent to the user cites what was verified instead — no further action unless the user adds detail.",
		);
	}
	const harnessErr = ev.checks.filter((c) => c.verdict === "harness-error");
	if (harnessErr.length > 0) {
		notes.push(
			"Some checks failed to RUN (infrastructure) — results are unknown, not negative. Re-run the harness before concluding anything.",
		);
	}
	if (ev.eval && ev.eval.verdict !== "passed") {
		notes.push(
			`The reply went through the groundedness gate (${ev.eval.verdict}, score ${ev.eval.score.toFixed(2)}) — read the final reply before sending anything else to the user.`,
		);
	}
	if (notes.length === 0) {
		notes.push("All checks completed with no anomalies — no action needed.");
	}
	return notes;
}

function atqlQuery(ev: EvidencePackWire): string {
	const id = ev.traceIds.otel ?? "(otel id unavailable)";
	return `POST /api/v1/query\n{"query": "SELECT name, service_name, duration_ns FROM spans WHERE trace_id = '${id}' ORDER BY start_time"}`;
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

	return (
		<div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
			<Link
				to="/chat"
				className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
			>
				<ArrowLeft className="size-4" aria-hidden /> Back to chat
			</Link>

			<header className="mt-4 flex items-start justify-between gap-4">
				<div>
					<h1 className="text-xl font-extrabold tracking-tight">
						{ticket.subject}
					</h1>
					<p className="mt-1 text-xs text-muted-foreground">
						{ticket.id} · {ticket.email} · {ticket.createdAt} · status{" "}
						<Badge variant="secondary" className="font-mono text-[10px]">
							{ticket.status}
						</Badge>
					</p>
				</div>
				<span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
					<ShieldCheck className="size-5" aria-hidden="true" />
				</span>
			</header>

			<section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-card">
				<h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
					User report
				</h2>
				<p className="mt-2 text-sm whitespace-pre-wrap">{ticket.body}</p>
			</section>

			{!evidence ? (
				<section className="mt-4 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
					No evidence pack attached to this ticket yet.
				</section>
			) : (
				<>
					<section className="mt-4 rounded-2xl border border-border bg-white p-5 shadow-card">
						<h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
							Verification plan
						</h2>
						<ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
							{evidence.plan.length > 0 ? (
								evidence.plan.map((p) => <li key={p}>{p}</li>)
							) : (
								<li className="list-none text-muted-foreground">
									(no plan recorded)
								</li>
							)}
						</ul>
					</section>

					<section className="mt-4 rounded-2xl border border-border bg-white p-5 shadow-card">
						<h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
							Checks run ({evidence.checks.length})
						</h2>
						<div className="mt-3 space-y-3">
							{evidence.checks.length === 0 && (
								<p className="text-sm text-muted-foreground">
									No webapp checks completed.
								</p>
							)}
							{evidence.checks.map((c) => (
								<div
									key={`${c.name}-${c.viewport}-${c.verdict}-${c.detail.slice(0, 30)}`}
									className="rounded-xl border border-border/70 p-3"
								>
									<div className="flex flex-wrap items-center gap-2">
										<span className="text-sm font-semibold">{c.name}</span>
										<Badge variant="outline" className="font-mono text-[10px]">
											{c.viewport}
										</Badge>
										<VerdictBadge verdict={c.verdict} />
									</div>
									<p className="mt-1 text-xs text-muted-foreground">
										{c.detail}
									</p>
									{c.screenshotPath && (
										<figure className="mt-2">
											<img
												src={`${API}/api/evidence/${c.screenshotPath}`}
												alt={`Screenshot: ${c.name} @ ${c.viewport}`}
												className="max-h-64 w-full rounded-lg border border-border object-contain"
												loading="lazy"
											/>
											<figcaption className="mt-1 font-mono text-[10px] text-muted-foreground">
												{c.screenshotPath}
											</figcaption>
										</figure>
									)}
								</div>
							))}
							{evidence.consoleErrors.length > 0 && (
								<div className="rounded-xl bg-red-50 p-3 text-xs text-red-800">
									<strong>Browser console errors:</strong>{" "}
									{evidence.consoleErrors.join(" · ")}
								</div>
							)}
						</div>
					</section>

					{evidence.codeFindings.length > 0 && (
						<section className="mt-4 rounded-2xl border border-border bg-white p-5 shadow-card">
							<h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
								Code findings
							</h2>
							<div className="mt-3 space-y-2">
								{evidence.codeFindings.map((f) => (
									<div
										key={`${f.file}-${f.line}-${f.snippet.slice(0, 30)}`}
										className="rounded-xl border border-border/70 p-3 font-mono text-xs"
									>
										<span className="font-bold">
											{f.file}:{f.line}
										</span>{" "}
										<span className="text-muted-foreground">
											— {f.relevance}
										</span>
										<pre className="mt-1 overflow-x-auto rounded bg-muted px-2 py-1.5">
											{f.snippet}
										</pre>
									</div>
								))}
							</div>
						</section>
					)}

					<section className="mt-4 rounded-2xl border border-border bg-white p-5 shadow-card">
						<h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
							Groundedness gate (Future AGI eval)
						</h2>
						{evidence.eval ? (
							<div className="mt-2 text-sm">
								<p className="font-semibold">
									{evidence.eval.evalName} {evidence.eval.score.toFixed(2)} /
									threshold {evidence.eval.threshold.toFixed(2)} —{" "}
									<Badge
										className={
											evidence.eval.verdict === "passed"
												? "border-0 bg-emerald-100 text-emerald-800"
												: evidence.eval.verdict === "regenerated"
													? "border-0 bg-amber-100 text-amber-800"
													: "border-0 bg-red-100 text-red-800"
										}
									>
										{evidence.eval.verdict}
									</Badge>
								</p>
								<p className="mt-1 text-xs text-muted-foreground">
									{evidence.eval.reason} · judge: {evidence.eval.judgeSource} ·
									ALK local faithfulness: {evidence.eval.localScore.toFixed(2)}
								</p>
								{evidence.eval.violations.length > 0 && (
									<ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
										{evidence.eval.violations.map((v) => (
											<li key={v.slice(0, 60)}>{v}</li>
										))}
									</ul>
								)}
							</div>
						) : (
							<p className="mt-2 text-sm text-muted-foreground">
								No gate outcome recorded for this turn.
							</p>
						)}
					</section>

					{evidence.draftReply !== evidence.finalReply && (
						<section className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
							<h2 className="text-xs font-bold tracking-wide text-amber-800 uppercase">
								The gate rewrote the agent's draft
							</h2>
							<details className="mt-2 text-sm">
								<summary className="cursor-pointer font-medium">
									Show the original draft (not sent to the user)
								</summary>
								<pre className="mt-2 overflow-x-auto rounded-lg bg-white p-3 text-xs whitespace-pre-wrap">
									{evidence.draftReply}
								</pre>
							</details>
						</section>
					)}

					<section className="mt-4 rounded-2xl border border-border bg-white p-5 shadow-card">
						<h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
							Agent reply (shipped to the user)
						</h2>
						<pre className="mt-2 text-sm whitespace-pre-wrap font-sans">
							{evidence.finalReply}
						</pre>
					</section>

					<section className="mt-4 rounded-2xl border border-primary/30 bg-primary/5 p-5">
						<h2 className="text-xs font-bold tracking-wide text-primary uppercase">
							Handoff notes — what to do next
						</h2>
						<ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
							{handoffNotes(evidence).map((n) => (
								<li key={n.slice(0, 60)}>{n}</li>
							))}
						</ul>
					</section>

					<section className="mt-4 rounded-2xl border border-border bg-white p-5 shadow-card">
						<h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
							Trace (TrajectDB)
						</h2>
						<p className="mt-2 font-mono text-xs text-muted-foreground">
							run: {evidence.traceIds.run ?? "—"} · otel:{" "}
							{evidence.traceIds.otel ?? "—"}
						</p>
						{evidence.traceIds.otel && (
							<div className="mt-2">
								<pre className="overflow-x-auto rounded-lg bg-muted px-3 py-2 font-mono text-[11px]">
									{atqlQuery(evidence)}
								</pre>
								<button
									type="button"
									className="mt-1 text-xs font-medium text-primary hover:underline"
									onClick={() => {
										void navigator.clipboard.writeText(atqlQuery(evidence));
									}}
								>
									Copy query
								</button>
							</div>
						)}
					</section>
				</>
			)}
		</div>
	);
}
