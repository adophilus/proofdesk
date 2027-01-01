import { HttpApiMiddleware } from "@effect/platform";
import { Context } from "effect";
import { UnauthorizedError } from "../common/errors";
import type { AuthUser } from "./endpoints";

/** Provided to handlers that sit behind the cookie-session middleware. */
export class CurrentUser extends Context.Tag("CurrentUser")<
	CurrentUser,
	AuthUser
>() {}

/**
 * Cookie-session middleware. Reads the `proofdesk_session` cookie, resolves the
 * user, and provides `CurrentUser` to handlers. 401 on missing/expired.
 */
export class AuthenticationMiddleware extends HttpApiMiddleware.Tag<AuthenticationMiddleware>()(
	"AuthenticationMiddleware",
	{ failure: UnauthorizedError, provides: CurrentUser },
) {}
