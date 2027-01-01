import { type FormEvent, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import AuthShell, {
	Field,
	inputClass,
	primaryButtonClass,
} from "../components/AuthShell";
import { useSeo } from "../lib/seo";

function safeNext(next: string | null): string {
	return next?.startsWith("/") && !next.startsWith("//") ? next : "/chat";
}

export default function Register() {
	const { register, user } = useAuth();
	useSeo({
		title: "Create an account | ProofDesk",
		description:
			"Create a ProofDesk account to file reports and track their verification.",
		canonical: "/register",
	});
	const navigate = useNavigate();
	const [params] = useSearchParams();
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	if (user) return <Navigate to={safeNext(params.get("next"))} replace />;

	async function onSubmit(e: FormEvent) {
		e.preventDefault();
		setError("");
		setBusy(true);
		try {
			await register(name.trim(), email.trim(), password);
			navigate(safeNext(params.get("next")), { replace: true });
		} catch (err) {
			setError(err instanceof Error ? err.message : "Something went wrong");
			setBusy(false);
		}
	}

	return (
		<AuthShell
			title="Create your account."
			sub="Track every report you file and its verification status."
			footer={
				<>
					Already have an account?{" "}
					<Link
						to={`/login${params.get("next") ? `?next=${encodeURIComponent(params.get("next") ?? "")}` : ""}`}
						className="font-bold text-ink underline hover:no-underline"
					>
						Log in
					</Link>
				</>
			}
		>
			<form onSubmit={onSubmit} noValidate>
				<Field label="Name" id="register-name">
					<input
						type="text"
						required
						autoComplete="name"
						value={name}
						id="register-name"
						onChange={(e) => setName(e.target.value)}
						placeholder="Ada Lovelace"
						className={inputClass}
					/>
				</Field>
				<Field label="Email" id="register-email">
					<input
						type="email"
						required
						autoComplete="email"
						value={email}
						id="register-email"
						onChange={(e) => setEmail(e.target.value)}
						placeholder="you@example.com"
						className={inputClass}
					/>
				</Field>
				<Field label="Password" id="register-password">
					<input
						type="password"
						required
						autoComplete="new-password"
						minLength={8}
						value={password}
						id="register-password"
						onChange={(e) => setPassword(e.target.value)}
						placeholder="At least 8 characters"
						className={inputClass}
					/>
				</Field>
				{error && (
					<p
						className="mt-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
						role="alert"
					>
						{error}
					</p>
				)}
				<button
					type="submit"
					disabled={busy}
					className={`${primaryButtonClass} mt-4`}
				>
					{busy ? "Creating account…" : "Create account"}
				</button>
			</form>
		</AuthShell>
	);
}
