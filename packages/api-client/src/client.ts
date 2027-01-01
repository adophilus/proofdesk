import { FetchHttpClient, type HttpApi, HttpApiClient } from "@effect/platform";
import { Api } from "@proofdesk/api";
import { Effect, Layer } from "effect";

const DEFAULT_BASE_URL = "http://127.0.0.1:3020";

export interface MakeApiClientOptions {
	/** Backend origin. Defaults to http://127.0.0.1:3020 (dev block, see AGENTS.md). */
	baseUrl?: string;
	/** Custom fetch (node smoke tests, mocks). Defaults to globalThis.fetch. */
	fetchImpl?: typeof fetch;
}

/** Fully typed client over the ProofDesk API (Auth, Tickets, Agent groups). */
type ApiGroups =
	typeof Api extends HttpApi.HttpApi<
		infer _Id,
		infer Groups,
		infer _Error,
		infer _R
	>
		? Groups
		: never;
type ApiTopLevelError =
	typeof Api extends HttpApi.HttpApi<
		infer _Id,
		infer _Groups,
		infer Error,
		infer _R
	>
		? Error
		: never;
export type ApiClient = HttpApiClient.Client<ApiGroups, ApiTopLevelError>;

// Cookie credentials ride on every request — auth sessions are httpOnly cookies.
const credentialsLive = Layer.succeed(FetchHttpClient.RequestInit, {
	credentials: "include",
} satisfies RequestInit);

/**
 * Typed client derived from the shared `@proofdesk/api` contract.
 * Onscript pattern: `makeApiClient` in packages/api-client over HttpApiClient.make.
 */
export const makeApiClient = (
	options: MakeApiClientOptions = {},
): Effect.Effect<ApiClient> =>
	HttpApiClient.make(Api, {
		baseUrl: options.baseUrl ?? DEFAULT_BASE_URL,
	}).pipe(
		Effect.provide(FetchHttpClient.layer),
		Effect.provide(
			Layer.merge(
				Layer.succeed(
					FetchHttpClient.Fetch,
					options.fetchImpl ?? globalThis.fetch,
				),
				credentialsLive,
			),
		),
	);

/** Sync convenience for non-Effect callers (webapp libs) — construction has no async effects. */
export const makeApiClientSync = (
	options: MakeApiClientOptions = {},
): ApiClient => Effect.runSync(makeApiClient(options));
