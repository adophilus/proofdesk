import { FileCheck2, ScanSearch, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

/** Split auth layout: form column + ink brand panel. */
export default function AuthShell({
	title,
	sub,
	footer,
	children,
}: {
	title: string;
	sub: string;
	/** small print below the form — switch-mode link */
	footer: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-16 lg:py-20">
			<div className="animate-rise">
				<h1 className="text-3xl font-black tracking-tight text-ink">{title}</h1>
				<p className="mt-2 text-sm text-subtle">{sub}</p>
				<div className="mt-8 rounded-2xl bg-white p-6 shadow-card sm:p-8">
					{children}
				</div>
				<p className="mt-5 text-center text-sm text-subtle">{footer}</p>
			</div>

			{/* brand panel — desktop only */}
			<aside className="relative hidden overflow-hidden rounded-3xl bg-ink px-10 py-12 text-white lg:block">
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0"
					style={{
						background:
							"radial-gradient(560px 300px at 85% 10%, rgb(56 189 248 / 0.18), transparent 70%), radial-gradient(420px 300px at 0% 100%, rgb(59 130 246 / 0.22), transparent 70%)",
					}}
				/>
				<p className="relative text-[11px] font-extrabold tracking-widest text-sky-300 uppercase">
					Why sign up?
				</p>
				<p className="relative mt-3 max-w-sm text-2xl leading-snug font-extrabold tracking-tight text-balance">
					File reports, track their verification, and keep every handoff in one
					place.
				</p>
				<ul className="relative mt-8 space-y-3 text-sm font-medium text-white/80">
					<li className="flex items-center gap-2.5">
						<ScanSearch className="size-4 text-sky-300" />
						Your report is reproduced against the real product, not guessed at
					</li>
					<li className="flex items-center gap-2.5">
						<FileCheck2 className="size-4 text-sky-300" />
						Every reply cites what the harnesses actually observed
					</li>
					<li className="flex items-center gap-2.5">
						<ShieldCheck className="size-4 text-sky-300" />
						Human handoffs arrive with a complete evidence pack
					</li>
				</ul>
			</aside>
		</div>
	);
}

/** Shared form field look for auth forms. Pass the same id to your input. */
export function Field({
	label,
	id,
	error,
	children,
}: {
	label: string;
	id: string;
	error?: string;
	children: ReactNode;
}) {
	return (
		<div className="mb-1.5">
			<label htmlFor={id} className="block text-sm font-bold text-ink">
				{label}
			</label>
			{children}
			{error && (
				<p className="mt-1 text-xs font-semibold text-red-600" role="alert">
					{error}
				</p>
			)}
		</div>
	);
}

export const inputClass =
	"mt-1.5 h-11 w-full rounded-xl border border-chip bg-page px-4 text-sm text-ink placeholder:text-subtle transition focus:border-sky-500 focus:bg-white focus:outline-2 focus:outline-sky-500";

export const primaryButtonClass =
	"flex h-12 w-full items-center justify-center rounded-full bg-ink text-sm font-extrabold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60";
