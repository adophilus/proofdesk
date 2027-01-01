// TEMP until @proofdesk/api-client lands in the webapp — hand-typed stand-in
// with the same contract surface (makeApiClient / AgentStream, credentials:
// "include" baked in, baseUrl from VITE_API_URL). Every call site imports
// only from this file, so when the real package lands the swap is: replace
// this body with `export * from "@proofdesk/api-client"` + re-create the
// `api` instance. No call-site changes.

export const API_BASE_URL: string =
	import.meta.env.VITE_API_URL ?? "http://127.0.0.1:3020";

// ——— wire types (mirror packages/api) ———

export interface AuthUser {
	id: string;
	name: string;
	email: string;
}

export interface ApiTicket {
	id: string;
	email: string;
	subject: string;
	body: string;
	status: string;
	createdAt: string;
}

export interface DoneEvalWire {
	evalName: string;
	score: number;
	threshold: number;
	verdict: string;
	reason: string;
	localScore: number;
	judgeSource: string;
	violations: string[];
}

export interface EvidenceCheckWire {
	name: string;
	viewport: string;
	verdict: string;
	screenshotPath: string | null;
	detail: string;
}

export interface EvidencePackWire {
	turnId: string;
	report: string;
	plan: string[];
	checks: EvidenceCheckWire[];
	consoleErrors: string[];
	codeFindings: Array<{
		file: string;
		line: number;
		snippet: string;
		relevance: string;
	}>;
	draftReply: string;
	finalReply: string;
	eval: DoneEvalWire | null;
	traceIds: { run: string | null; otel: string | null };
	createdAt: string;
}

export class ApiError extends Error {
	status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}

/** HttpApiClient-style response envelope — handlers read `.body`. */
export interface Envelope<T> {
	status: number;
	body: T;
}

interface CallArgs {
	path?: Record<string, string>;
	payload?: unknown;
}

export interface ApiClient {
	auth: {
		register(args: {
			payload: { name: string; email: string; password: string };
		}): Promise<Envelope<{ user: AuthUser }>>;
		login(args: {
			payload: { email: string; password: string };
		}): Promise<Envelope<{ user: AuthUser }>>;
		logout(): Promise<Envelope<{ ok: true }>>;
		me(): Promise<Envelope<{ user: AuthUser }>>;
	};
	tickets: {
		create(args: {
			payload: { email: string; subject: string; body: string };
		}): Promise<Envelope<{ ticket: ApiTicket }>>;
		list(): Promise<Envelope<{ tickets: ApiTicket[] }>>;
		get(args: {
			path: { id: string };
		}): Promise<
			Envelope<{ ticket: ApiTicket; evidence: EvidencePackWire | null }>
		>;
		createWithEvidence(args: {
			payload: {
				email: string;
				subject: string;
				body: string;
				sessionId: string;
				turnId: string;
			};
		}): Promise<
			Envelope<{
				ticket: { id: string; subject: string; status: string };
				evidenceAttached: boolean;
			}>
		>;
		getEvidence(args: { path: { id: string } }): Promise<
			Envelope<{
				ticket: ApiTicket;
				evidence: EvidencePackWire | null;
			}>
		>;
	};
	agent: {
		session(): Promise<Envelope<{ sessionId: string }>>;
		prompt(args: {
			path: { id: string };
			payload: { message: string };
		}): Promise<Envelope<{ ok: true }>>;
		liveness(args: {
			path: { id: string };
		}): Promise<Envelope<{ alive: boolean }>>;
	};
}

async function call<T>(
	fetchImpl: typeof fetch,
	baseUrl: string,
	method: "GET" | "POST",
	path: string,
	args: CallArgs = {},
): Promise<Envelope<T>> {
	const res = await fetchImpl(`${baseUrl}${path}`, {
		method,
		// CORS + the SameSite=Lax session cookie must ride on EVERY call
		credentials: "include",
		headers:
			args.payload === undefined
				? undefined
				: { "Content-Type": "application/json" },
		body: args.payload === undefined ? undefined : JSON.stringify(args.payload),
	});
	const data: unknown = await res.json().catch(() => ({}));
	if (!res.ok) {
		const message =
			typeof data === "object" &&
			data !== null &&
			"error" in data &&
			typeof data.error === "string"
				? data.error
				: `Request failed (${res.status})`;
		throw new ApiError(message, res.status);
	}
	return { status: res.status, body: data as T };
}

function sub(path: string, params: Record<string, string>): string {
	let out = path;
	for (const [key, value] of Object.entries(params)) {
		out = out.replace(`:${key}`, encodeURIComponent(value));
	}
	return out;
}

export function makeApiClient(opts?: {
	baseUrl?: string;
	fetchImpl?: typeof fetch;
}): ApiClient {
	const doFetch = opts?.fetchImpl ?? fetch.bind(globalThis);
	const base = opts?.baseUrl ?? API_BASE_URL;
	const callApi = <T>(
		method: "GET" | "POST",
		path: string,
		args?: CallArgs,
	): Promise<Envelope<T>> => call<T>(doFetch, base, method, path, args);
	return {
		auth: {
			register: (args) => callApi("POST", "/api/auth/register", args),
			login: (args) => callApi("POST", "/api/auth/login", args),
			logout: () => callApi("POST", "/api/auth/logout"),
			me: () => callApi("GET", "/api/auth/me"),
		},
		tickets: {
			create: (args) => callApi("POST", "/api/tickets", args),
			list: () => callApi("GET", "/api/tickets"),
			get: (args) => callApi("GET", sub("/api/tickets/:id", args.path)),
			createWithEvidence: (args) =>
				callApi("POST", "/api/tickets/evidence", args),
			getEvidence: (args) =>
				callApi("GET", sub("/api/tickets/:id/evidence", args.path)),
		},
		agent: {
			session: () => callApi("POST", "/api/agent/session"),
			prompt: (args) =>
				callApi("POST", sub("/api/agent/prompt/:id", args.path), args),
			liveness: (args) =>
				callApi("GET", sub("/api/agent/session/:id", args.path)),
		},
	};
}

/** Shared instance — every call site uses this. */
export const api: ApiClient = makeApiClient();

/** TEMP: credentials-baked fetch for endpoints outside the client's groups.
 * Folds into @proofdesk/api-client when needed. */
export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
	return fetch(`${API_BASE_URL}${path}`, { credentials: "include", ...init });
}

/** EventSource wrapper for GET /api/agent/stream/:id — withCredentials so
 * the session cookie rides along (EventSource can't go through the client). */
export class AgentStream {
	private readonly es: EventSource;

	constructor(sessionId: string, baseUrl: string = API_BASE_URL) {
		this.es = new EventSource(
			`${baseUrl}/api/agent/stream/${encodeURIComponent(sessionId)}`,
			{ withCredentials: true },
		);
	}

	/** SSE data payload for a wire event (delta | tool | done | error). */
	addEventListener(
		type: "delta" | "tool" | "done" | "error",
		onData: (data: string) => void,
	): void {
		this.es.addEventListener(type, (e) =>
			onData((e as MessageEvent<string>).data),
		);
	}

	/** Native reconnect/terminal hook — check readyState to tell them apart. */
	set onError(fn: ((ev: Event) => void) | null) {
		this.es.onerror = fn;
	}
	get readyState(): number {
		return this.es.readyState;
	}
	static readonly CLOSED = EventSource.CLOSED;

	close(): void {
		this.es.close();
	}
}
