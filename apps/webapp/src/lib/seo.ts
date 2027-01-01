import { useEffect } from "react";

export const SITE_URL = "https://proofdesk.example";
export const SITE_TITLE = "ProofDesk — evidence-first support";
export const DEFAULT_DESCRIPTION =
	"A frontline support agent that verifies your report against the real product before responding.";

export interface SeoOptions {
	title: string;
	description: string;
	canonical?: string;
	ogType?: "website" | "article";
	robots?: string;
	jsonLd?: object;
}

export function organizationJsonLd() {
	return {
		"@context": "https://schema.org",
		"@type": "Organization",
		name: "ProofDesk",
		url: SITE_URL,
		description: DEFAULT_DESCRIPTION,
	};
}

export function webSiteJsonLd(withSearchAction = false) {
	return {
		"@context": "https://schema.org",
		"@type": "WebSite",
		name: "ProofDesk",
		url: SITE_URL,
		...(withSearchAction
			? {
					potentialAction: {
						"@type": "SearchAction",
						target: {
							"@type": "EntryPoint",
							urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
						},
						"query-input": "required name=search_term_string",
					},
				}
			: {}),
	};
}

export function webPageJsonLd(name: string, description: string, path: string) {
	return {
		"@context": "https://schema.org",
		"@type": "WebPage",
		name,
		description,
		url: `${SITE_URL}${path}`,
	};
}

// ——— the hook ———

/** Set or create a meta tag and return an undo that restores the prior state. */
function setMeta(
	attr: "name" | "property",
	key: string,
	value: string,
): () => void {
	const el = document.head.querySelector<HTMLMetaElement>(
		`meta[${attr}="${key}"]`,
	);
	if (!el) {
		const created = document.createElement("meta");
		created.setAttribute(attr, key);
		document.head.appendChild(created);
		return () => created.remove();
	}
	const prev = el.getAttribute("content");
	el.setAttribute("content", value);
	return () => {
		if (prev === null) el.removeAttribute("content");
		else el.setAttribute("content", prev);
	};
}

/** Per-route SEO for the SPA: document title, meta description, canonical,
 * OG/Twitter tags, and one JSON-LD script. Every tag the route touches is
 * restored (or removed) on unmount, so navigations leave no residue. */
export function useSeo({
	title,
	description,
	canonical,
	ogType = "website",
	robots,
	jsonLd,
}: SeoOptions) {
	// stringify once so the effect doesn't re-run on every render's new object
	const jsonLdText = jsonLd ? JSON.stringify(jsonLd) : "";

	useEffect(() => {
		document.title = title;
		const url = toAbsolute(canonical ?? window.location.pathname);

		const undoFns = [
			setMeta("name", "description", description),
			setMeta("property", "og:title", title),
			setMeta("property", "og:description", description),
			setMeta("property", "og:type", ogType),
			setMeta("property", "og:url", url),
			setMeta("name", "twitter:card", "summary_large_image"),
			setMeta("name", "twitter:title", title),
			setMeta("name", "twitter:description", description),
		];
		if (robots) undoFns.push(setMeta("name", "robots", robots));

		const link = document.createElement("link");
		link.rel = "canonical";
		link.href = url;
		document.head.appendChild(link);

		let script: HTMLScriptElement | null = null;
		if (jsonLdText) {
			script = document.createElement("script");
			script.type = "application/ld+json";
			script.dataset.seoRoute = "";
			script.textContent = jsonLdText;
			document.head.appendChild(script);
		}

		return () => {
			document.title = SITE_TITLE;
			for (const undo of undoFns) undo();
			link.remove();
			script?.remove();
		};
	}, [title, description, canonical, ogType, jsonLdText, robots]);
}

function toAbsolute(canonical: string): string {
	return canonical.startsWith("http")
		? canonical
		: `${SITE_URL}${canonical.startsWith("/") ? "" : "/"}${canonical}`;
}
