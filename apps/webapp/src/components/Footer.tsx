import { ShieldCheck } from "lucide-react";

export default function Footer() {
	return (
		<footer className="mt-16 border-t border-chip bg-white">
			<div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-subtle sm:flex-row sm:px-6">
				<p className="flex items-center gap-2">
					<ShieldCheck className="size-3.5 text-sky-600" aria-hidden="true" />
					<b className="text-ink">ProofDesk.</b> It checks before it answers.
				</p>
				<p>© 2027 ProofDesk — Future AGI Hacks entry. Demo build.</p>
			</div>
		</footer>
	);
}
