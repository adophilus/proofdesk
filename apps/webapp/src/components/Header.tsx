import { ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "./ui/dropdown-menu";

function initials(name: string): string {
	return name
		.split(" ")
		.map((part) => part[0]?.toUpperCase() ?? "")
		.slice(0, 2)
		.join("");
}

export default function Header() {
	const navigate = useNavigate();
	const { user, logout } = useAuth();

	return (
		<header className="border-b border-chip bg-white">
			<div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
				<Link
					to="/"
					className="flex items-center gap-2 font-extrabold text-ink"
				>
					<ShieldCheck className="size-5 text-sky-600" aria-hidden="true" />
					ProofDesk
				</Link>

				<nav className="flex items-center gap-4 text-sm" aria-label="Main">
					<Link to="/" className="font-semibold text-body hover:underline">
						Dashboard
					</Link>
					<Link to="/chat" className="font-semibold text-body hover:underline">
						Report an issue
					</Link>
					{user ? (
						<DropdownMenu>
							<DropdownMenuTrigger
								aria-label="Account menu"
								className="flex items-center gap-2 rounded-full p-1 pr-2.5 hover:bg-chip"
							>
								<span
									aria-hidden="true"
									className="grid size-7 place-items-center rounded-full bg-ink text-[11px] font-extrabold text-white"
								>
									{initials(user.name)}
								</span>
								<span className="hidden max-w-28 truncate text-sm font-bold text-ink lg:block">
									{user.name.split(" ")[0]}
								</span>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								<DropdownMenuItem
									onClick={() => {
										void logout();
										navigate("/");
									}}
								>
									Log out
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					) : (
						<Link
							to="/login"
							className="rounded-full bg-ink px-4 py-2 text-xs font-extrabold text-white transition hover:bg-black"
						>
							Log in
						</Link>
					)}
				</nav>
			</div>
		</header>
	);
}
