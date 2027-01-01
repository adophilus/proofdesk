import { HttpServerRequest } from "@effect/platform";
import {
	AuthenticationMiddleware,
	UnauthorizedError,
} from "@proofdesk/api";
import { Effect, Layer } from "effect";
import { AuthService } from "./service";
import { SESSION_COOKIE } from "./session-cookie";

/**
 * Onscript-style AuthenticationMiddlewareLive: reads the proofdesk_session
 * cookie off the request, resolves the user through AuthService, and
 * provides CurrentUser to every handler behind the middleware.
 */
export const AuthenticationMiddlewareLive = Layer.effect(
	AuthenticationMiddleware,
	Effect.gen(function* () {
		const auth = yield* AuthService;

		return Effect.gen(function* () {
			const request = yield* HttpServerRequest.HttpServerRequest;
			const cookie = request.headers.cookie ?? "";
			const token = cookie
				.split(";")
				.map((part) => part.trim())
				.find((part) => part.startsWith(`${SESSION_COOKIE}=`))
				?.slice(SESSION_COOKIE.length + 1);
			const result = yield* auth.userByToken(token).pipe(
				Effect.catchTag("UnauthorizedError", (err) => Effect.fail(err)),
				Effect.catchAll((err) =>
					Effect.fail(
						new UnauthorizedError({
							error:
								err instanceof UnauthorizedError
									? err.error
									: "Not authenticated",
						}),
					),
				),
			);
			return result;
		});
	}),
);
