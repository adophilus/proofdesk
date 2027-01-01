import { HttpApiGroup } from "@effect/platform";
import { UnauthorizedError } from "../common/errors";
import {
	LoginEndpoint,
	LogoutEndpoint,
	MeEndpoint,
	RegisterEndpoint,
} from "./endpoints";
import { AuthenticationMiddleware } from "./middleware";

/** Public: register/login/logout handle the session cookie themselves. */
export const AuthApi = HttpApiGroup.make("Auth")
	.add(RegisterEndpoint)
	.add(LoginEndpoint)
	.add(LogoutEndpoint);

/** Protected: /me sits behind the cookie-session middleware. */
export const AuthMeApi = HttpApiGroup.make("AuthMe")
	.add(MeEndpoint)
	.addError(UnauthorizedError, { status: 401 })
	.middleware(AuthenticationMiddleware);
