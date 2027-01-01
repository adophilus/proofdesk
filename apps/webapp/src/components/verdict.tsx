import { cn } from "cn";

// ——— the verdict color system ———
// Four harness verdicts, one restrained palette. Engineering tooling: tinted
// chips with a status dot, not colored pills everywhere.
//   pass            → emerald  (verified, report contradicted)
//   fail            → red      (report reproduced — real bug)
//   cannot-reproduce→ amber    (evidence contradicts the report — honest miss)
//   harness-error   → zinc     (infrastructure failed — result UNKNOWN, not negative)

export interface VerdictTone {
	/** chip classes: bg / text */
	chip: string;
	/** dot color */
	dot: string;
	/** soft surface tint for cards / rows */
	surface: string;
	/** strong accent (borders, rails) */
	edge: string;
}

export const VERDICT_TONES = {
	pass: {
		chip: "bg-emerald-50 text-emerald-700 border-emerald-200",
		dot: "bg-emerald-500",
		surface: "bg-emerald-50/60",
		edge: "border-emerald-300",
	},
	fail: {
		chip: "bg-red-50 text-red-700 border-red-200",
		dot: "bg-red-500",
		surface: "bg-red-50/60",
		edge: "border-red-300",
	},
	"cannot-reproduce": {
		chip: "bg-amber-50 text-amber-700 border-amber-200",
		dot: "bg-amber-500",
		surface: "bg-amber-50/60",
		edge: "border-amber-300",
	},
	"harness-error": {
		chip: "bg-zinc-100 text-zinc-600 border-zinc-200",
		dot: "bg-zinc-400",
		surface: "bg-zinc-50",
		edge: "border-zinc-300",
	},
} as const satisfies Record<string, VerdictTone>;

type VerdictKey = keyof typeof VERDICT_TONES;

const FALLBACK_TONE: VerdictTone = {
	chip: "bg-muted text-muted-foreground border-border",
	dot: "bg-muted-foreground/50",
	surface: "bg-muted/40",
	edge: "border-border",
};

export function verdictTone(verdict: string): VerdictTone {
	return VERDICT_TONES[verdict as VerdictKey] ?? FALLBACK_TONE;
}

export const VERDICT_LABELS: Record<string, string> = {
	pass: "pass",
	fail: "reproduced",
	"cannot-reproduce": "could not reproduce",
	"harness-error": "harness error",
};

/** The shared verdict chip: status dot + mono label. */
export function VerdictBadge({
	verdict,
	className,
}: {
	verdict: string;
	className?: string;
}) {
	const tone = verdictTone(verdict);
	return (
		<span
			data-verdict={verdict}
			className={cn(
				"inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full border px-2 font-mono text-[10px] font-semibold tracking-wide uppercase",
				tone.chip,
				className,
			)}
		>
			<span aria-hidden="true" className={cn("size-1.5 rounded-full", tone.dot)} />
			{VERDICT_LABELS[verdict] ?? verdict}
		</span>
	);
}

// ——— groundedness gate verdicts ———

export const GATE_TONES: Record<string, VerdictTone> = {
	passed: VERDICT_TONES.pass,
	regenerated: VERDICT_TONES["cannot-reproduce"],
	refused: VERDICT_TONES.fail,
};

export function gateTone(verdict: string): VerdictTone {
	return GATE_TONES[verdict as VerdictKey] ?? FALLBACK_TONE;
}

// ——— mechanical top-line verdict (no LLM in this path) ———

export interface OverallVerdict {
	key: "reproduced" | "not-reproduced" | "harness-error" | "no-checks";
	label: string;
	tone: VerdictTone;
	/** one-line plain-language meaning for the summary strip */
	plain: string;
}

/** Derive the top-line verdict from check verdicts — same rule everywhere. */
export function deriveOverallVerdict(
	checks: Array<{ verdict: string }>,
): OverallVerdict {
	const has = (v: string) => checks.some((c) => c.verdict === v);
	if (has("fail")) {
		return {
			key: "reproduced",
			label: "reproduced",
			tone: VERDICT_TONES.fail,
			plain: "Automated checks confirmed the reported behavior against the live product.",
		};
	}
	if (has("harness-error")) {
		return {
			key: "harness-error",
			label: "inconclusive",
			tone: VERDICT_TONES["harness-error"],
			plain: "Check infrastructure failed — results are unknown, not negative.",
		};
	}
	if (checks.length > 0) {
		return {
			key: "not-reproduced",
			label: "not reproduced",
			tone: VERDICT_TONES["cannot-reproduce"],
			plain: "Every automated check contradicts the report — the product did not behave as described.",
		};
	}
	return {
		key: "no-checks",
		label: "no checks ran",
		tone: VERDICT_TONES["harness-error"],
		plain: "No webapp checks completed — nothing was verified.",
	};
}
