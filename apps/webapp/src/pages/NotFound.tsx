import { Link } from "react-router-dom";
import { ArrowRightIcon } from "../components/icons";
import { useSeo } from "../lib/seo";

export default function NotFound() {
	useSeo({
		title: "Page not found | ProofDesk",
		description: "That page doesn't exist. Head back to the dashboard.",
	});
	return (
		<div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-20 text-center sm:px-6">
			<p
				className="pointer-events-none text-[7rem] leading-none font-black tracking-tighter text-sky-100 select-none sm:text-[10rem]"
				aria-hidden="true"
			>
				404
			</p>
			<h1 className="mt-6 text-4xl font-black tracking-tight text-ink sm:text-5xl">
				Nothing to verify here.
			</h1>
			<p className="mt-3 max-w-md text-sm text-body/80">
				The page you're after doesn't exist — and unlike our agent, this one
				won't invent an answer about where it went.
			</p>
			<div className="mt-7 flex flex-wrap justify-center gap-3">
				<Link
					to="/"
					className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-extrabold text-white transition hover:bg-black"
				>
					Back to the dashboard
					<ArrowRightIcon className="size-4" />
				</Link>
			</div>
		</div>
	);
}
