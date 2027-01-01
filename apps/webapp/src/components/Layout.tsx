import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Footer from "./Footer";
import Header from "./Header";

function ScrollToTop() {
	const location = useLocation();
	// biome-ignore lint/correctness/useExhaustiveDependencies: intentionally re-runs on every route change
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [location]);
	return null;
}

export default function Layout() {
	return (
		<div className="flex min-h-screen flex-col">
			<ScrollToTop />
			<Header />
			<main className="flex-1">
				<Outlet />
			</main>
			<Footer />
		</div>
	);
}
