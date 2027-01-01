import { ArrowRight, FileCheck2, HandHeart, ScanSearch } from "lucide-react";
import { Link } from "react-router-dom";
import { useSeo } from "../lib/seo";

const STEPS = [
	{
		icon: ScanSearch,
		title: "1 · Report",
		body: "Describe what went wrong in plain language. Attach nothing, prove nothing — that's the agent's job.",
	},
	{
		icon: FileCheck2,
		title: "2 · Verify",
		body: "The agent reproduces your report against the real product (webapp, code) before it says anything.",
	},
	{
		icon: HandHeart,
		title: "3 · Resolve or hand off",
		body: "Grounded answer if it can verify one — otherwise a human picks it up with the full evidence pack.",
	},
];

export default function Home() {
	useSeo({
		title: "ProofDesk — evidence-first support",
		description:
			"A frontline support agent that verifies your report against the real product before responding.",
	});
	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
			<section className="max-w-3xl">
				<p className="inline-flex items-center gap-2 rounded-full border border-chip bg-page px-3.5 py-1 text-[11px] font-extrabold tracking-widest text-subtle uppercase">
					Future AGI Hacks · skeleton build
				</p>
				<h1 className="mt-4 text-4xl font-black tracking-tight text-balance text-ink sm:text-5xl">
					Support that checks before it answers.
				</h1>
				<p className="mt-4 text-base leading-relaxed text-body sm:text-lg">
					ProofDesk is a frontline support agent that treats your bug report as
					a claim to verify, not a prompt to improvise over. It runs
					verification harnesses against the real product, answers only from
					what it observed, and hands a human a complete evidence pack when
					escalation is the honest move.
				</p>
				<div className="mt-8 flex flex-wrap gap-3">
					<Link
						to="/chat"
						className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-extrabold text-white transition hover:bg-black"
					>
						Report an issue
						<ArrowRight className="size-4" aria-hidden="true" />
					</Link>
				</div>
			</section>

			<section className="mt-16 grid gap-4 sm:grid-cols-3">
				{STEPS.map((step) => (
					<div
						key={step.title}
						className="rounded-2xl border border-chip bg-white p-6 shadow-card"
					>
						<step.icon className="size-6 text-sky-600" aria-hidden="true" />
						<h2 className="mt-3 text-sm font-extrabold tracking-wide text-ink uppercase">
							{step.title}
						</h2>
						<p className="mt-2 text-sm leading-relaxed text-body">
							{step.body}
						</p>
					</div>
				))}
			</section>

			<section className="mt-12 rounded-2xl border border-chip bg-page p-6">
				<h2 className="text-sm font-extrabold tracking-wide text-subtle uppercase">
					Skeleton status
				</h2>
				<p className="mt-2 text-sm text-body">
					This build ships the working plumbing: auth, ticket intake, and the
					agent chat over SSE with a scripted verification plan. The real
					harnesses (Playwright reproduction, code-scan), groundedness evals,
					and trace-backed handoff land in phase 2.
				</p>
			</section>
		</div>
	);
}
