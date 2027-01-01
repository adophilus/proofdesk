import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Spinner } from "../components/ui/spinner";
import { useAuth } from "./AuthContext";

/** Route guard: waits for the session check, then bounces logged-out users
 *  to /login with a ?next= round-trip back to where they were headed. */
export default function RequireAuth({ children }: { children: ReactNode }) {
	const { user, loading } = useAuth();
	const location = useLocation();

	if (loading) {
		return (
			<div className="mx-auto flex max-w-7xl justify-center px-4 py-32">
				<Spinner className="size-6 text-subtle" />
			</div>
		);
	}
	if (!user) {
		const next = encodeURIComponent(location.pathname + location.search);
		return <Navigate to={`/login?next=${next}`} replace />;
	}
	return <>{children}</>;
}
