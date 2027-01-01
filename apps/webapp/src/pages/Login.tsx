import { type FormEvent, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import AuthShell, {
	Field,
	inputClass,
	primaryButtonClass,
} from "../components/AuthShell";
import { useSeo } from "../lib/seo";

/** Only allow same-origin relative paths as post-login redirect targets. */
function safeNext(next: string | null): string {
	return next?.startsWith("/") && !next.startsWith("//") ? next : "/chat";
}

export default function Login() {
	const { login, user } = useAuth();
	useSeo({
		title: "Log in | ProofDesk",
		description: "Log in to file reports and track their verification.",
		canonical: "/login",
	});
	const navigate = useNavigate();
	const [params] = useSearchParams();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	// already signed in — no reason to see this form
	if (user) return <Navigate to={safeNext(params.get("next"))} replace />;

	async function onSubmit(e: FormEvent) {
		e.preventDefault();
		setError("");
		setBusy(true);
		try {
			await login(email.trim(), password);
			navigate(safeNext(params.get("next")), { replace: true });
		} catch (err) {
			setError(err instanceof Error ? err.message : "Something went wrong");
			setBusy(false);
		}
	}

	return (
		<AuthShell
			title="Welcome back."
			sub="Log in to file reports and track their verification."
			footer={
				<>
					New around here?{" "}
					<Link
						to={`/register${params.get("next") ? `?next=${encodeURIComponent(params.get("next") ?? "")}` : ""}`}
						className="font-bold text-ink underline hover:no-underline"
					>
						Create an account
					</Link>
				</>
			}
		>
			<form onSubmit={onSubmit} noValidate>
				<Field label="Email" id="login-email">
					<input
						type="email"
						required
						autoComplete="email"
						value={email}
						id="login-email"
						onChange={(e) => setEmail(e.target.value)}
						placeholder="you@example.com"
						className={inputClass}
					/>
				</Field>
				<Field label="Password" id="login-password">
					<input
						type="password"
						required
						autoComplete="current-password"
						value={password}
						id="login-password"
						onChange={(e) => setPassword(e.target.value)}
						placeholder="Your password"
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
					{busy ? "Logging in…" : "Log in"}
				</button>
			</form>
		</AuthShell>
	);
}
