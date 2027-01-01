import { type CSSProperties, useEffect, useRef } from "react";

// Single shared observer for the whole app; an element is unobserved the
// moment it reveals, so the observer shrinks as the page settles.
let observer: IntersectionObserver | null = null;

function sharedObserver(): IntersectionObserver {
	observer ??= new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					entry.target.classList.add("is-revealed");
					observer?.unobserve(entry.target);
				}
			}
		},
		{ threshold: 0.15, rootMargin: "0px 0px -32px 0px" },
	);
	return observer;
}

/** Reveal-on-scroll: attach the returned ref to an element carrying the
 * `reveal` class. It fades/slides up the first time it enters the viewport.
 * With prefers-reduced-motion, the content is shown immediately, untransformed. */
export function useReveal<T extends HTMLElement = HTMLDivElement>() {
	const ref = useRef<T>(null);

	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			el.classList.add("is-revealed");
			return;
		}
		const obs = sharedObserver();
		obs.observe(el);
		return () => obs.unobserve(el);
	}, []);

	return ref;
}

/** Inline style that delays a reveal by 80ms per step (stagger grids/tiles). */
export function revealStagger(index: number): CSSProperties {
	return { "--reveal-delay": `${index * 80}ms` } as CSSProperties;
}
