import type { ReactNode } from "react";

interface PageShellProps {
	eyebrow?: string;
	title: string;
	sub?: string;
	children: ReactNode;
}

/** Shared hero + content frame for every static/landing page, so the whole
 *  content layer reads as one designed system. */
export default function PageShell({
	eyebrow,
	title,
	sub,
	children,
}: PageShellProps) {
	return (
		<article>
			<header className="relative overflow-hidden bg-ink text-white">
				{/* atmosphere: lime bloom + fine grid, clipped to the band */}
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0"
					style={{
						background:
							"radial-gradient(640px 320px at 82% 0%, rgb(227 247 126 / 0.22), transparent 70%), radial-gradient(420px 260px at 8% 110%, rgb(61 81 245 / 0.28), transparent 70%)",
					}}
				/>
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 opacity-[0.05]"
					style={{
						backgroundImage:
							"linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
						backgroundSize: "44px 44px",
					}}
				/>
				<div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
					{eyebrow && (
						<p className="animate-rise inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[11px] font-extrabold tracking-widest text-lime uppercase">
							{eyebrow}
						</p>
					)}
					<h1 className="animate-rise mt-4 max-w-3xl text-4xl font-black tracking-tight text-balance sm:text-5xl">
						{title}
					</h1>
					{sub && (
						<p
							className="animate-rise mt-4 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg"
							style={{ animationDelay: "80ms" }}
						>
							{sub}
						</p>
					)}
				</div>
			</header>
			<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
				{children}
			</div>
		</article>
	);
}
