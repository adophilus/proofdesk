import { HttpApiEndpoint } from "@effect/platform";
import { Schema } from "effect";

/** { user: { id, name, email } } — the wire shape every auth success returns. */
export interface AuthUser {
	id: string;
	name: string;
	email: string;
}

const UserSchema = Schema.Struct({
	id: Schema.String,
	name: Schema.String,
	email: Schema.String,
});

export const AuthSuccess = Schema.Struct({ user: UserSchema });

export const OkSchema = Schema.Struct({ ok: Schema.Literal(true) });

export const RegisterEndpoint = HttpApiEndpoint.post(
	"register",
	"/api/auth/register",
)
	.setPayload(
		Schema.Struct({
			name: Schema.String,
			email: Schema.String,
			password: Schema.String,
		}),
	)
	.addSuccess(AuthSuccess, { status: 201 });

export const LoginEndpoint = HttpApiEndpoint.post("login", "/api/auth/login")
	.setPayload(
		Schema.Struct({
			email: Schema.String,
			password: Schema.String,
		}),
	)
	.addSuccess(AuthSuccess);

export const LogoutEndpoint = HttpApiEndpoint.post(
	"logout",
	"/api/auth/logout",
).addSuccess(OkSchema);

export const MeEndpoint = HttpApiEndpoint.get("me", "/api/auth/me").addSuccess(
	AuthSuccess,
);
