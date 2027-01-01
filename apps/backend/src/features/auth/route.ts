import {
	HttpApiBuilder,
	HttpServerRequest,
	HttpServerResponse,
} from "@effect/platform";
import { Api, CurrentUser } from "@proofdesk/api";
import { Effect } from "effect";
import { AuthService } from "./service";
import { SESSION_COOKIE } from "./session-cookie";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v: unknown): string => (typeof v === "string" ? v : "");

const readJson = (request: HttpServerRequest.HttpServerRequest) =>
	request.json.pipe(
		Effect.flatMap((u) => Effect.succeed((u ?? {}) as Record<string, unknown>)),
		Effect.catchAll(() => Effect.succeed({} as Record<string, unknown>)),
	);

const internalServerError = (err: unknown) =>
	HttpServerResponse.unsafeJson(
		{ error: err instanceof Error ? err.message : "Internal error" },
		{ status: 500 },
	);

/** Auth group — register/login/logout speak raw responses so the Set-Cookie
 * header and the exact legacy error bodies are preserved byte-for-byte.
 * /me is schema-encoded (its success shape is fully static). */
export const AuthApiLive = HttpApiBuilder.group(Api, "Auth", (handlers) =>
	handlers
		.handleRaw("register", () =>
			Effect.gen(function* () {
				const auth = yield* AuthService;
				const request = yield* HttpServerRequest.HttpServerRequest;
				const body = yield* readJson(request);
				const nameTrim = str(body.name).trim();
				const emailNorm = str(body.email).trim().toLowerCase();
				const password = str(body.password);

				if (!nameTrim || nameTrim.length > 80) {
					return HttpServerResponse.unsafeJson(
						{ error: "Name is required (max 80 chars)" },
						{ status: 400 },
					);
				}
				if (!emailNorm || !EMAIL_RE.test(emailNorm) || emailNorm.length > 160) {
					return HttpServerResponse.unsafeJson(
						{ error: "Enter a valid email address" },
						{ status: 400 },
					);
				}
				if (password.length < 8 || password.length > 200) {
					return HttpServerResponse.unsafeJson(
						{ error: "Password must be at least 8 characters" },
						{ status: 400 },
					);
				}

				const result = yield* auth
					.register({ name: nameTrim, email: emailNorm, password })
					.pipe(
						Effect.catchTag("ConflictError", (err) =>
							Effect.succeed(
								HttpServerResponse.unsafeJson(
									{ error: err.error },
									{ status: 409 },
								),
							),
						),
						Effect.catchAll((err) => Effect.succeed(internalServerError(err))),
					);
				if ("setCookie" in result) {
					return HttpServerResponse.unsafeJson(
						{ user: result.user },
						{ status: 201, headers: { "set-cookie": result.setCookie } },
					);
				}
				return result;
			}),
		)
		.handleRaw("login", () =>
			Effect.gen(function* () {
				const auth = yield* AuthService;
				const request = yield* HttpServerRequest.HttpServerRequest;
				const body = yield* readJson(request);
				const emailNorm = str(body.email).trim().toLowerCase();
				const password = str(body.password);

				const result = yield* auth.login(emailNorm, password).pipe(
					Effect.catchTag("UnauthorizedError", (err) =>
						Effect.succeed(
							HttpServerResponse.unsafeJson(
								{ error: err.error },
								{ status: 401 },
							),
						),
					),
					Effect.catchAll((err) => Effect.succeed(internalServerError(err))),
				);
				if ("setCookie" in result) {
					return HttpServerResponse.unsafeJson(
						{ user: result.user },
						{ headers: { "set-cookie": result.setCookie } },
					);
				}
				return result;
			}),
		)
		.handleRaw("logout", () =>
			Effect.gen(function* () {
				const auth = yield* AuthService;
				const request = yield* HttpServerRequest.HttpServerRequest;
				const cookie = request.headers.cookie ?? "";
				const token = cookie
					.split(";")
					.map((part) => part.trim())
					.find((part) => part.startsWith(`${SESSION_COOKIE}=`))
					?.slice(SESSION_COOKIE.length + 1);

				const result = yield* auth
					.logout(token)
					.pipe(
						Effect.catchAll((err) => Effect.succeed(internalServerError(err))),
					);
				if ("clearCookie" in result) {
					return yield* HttpServerResponse.unsafeJson(
						{ ok: result.ok },
						{ headers: { "set-cookie": result.clearCookie } },
					);
				}
				return result;
			}),
		),
);

/** /me — the only protected auth endpoint (middleware provides CurrentUser). */
export const MeApiLive = HttpApiBuilder.group(Api, "AuthMe", (handlers) =>
	handlers.handle("me", () =>
		Effect.gen(function* () {
			const user = yield* CurrentUser;
			return { user };
		}),
	),
);
