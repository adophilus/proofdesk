import { ConflictError, UnauthorizedError } from "@proofdesk/api";
import bcryptjs from "bcryptjs";
import { Context, Effect, Layer } from "effect";
import { type AuthUser, SessionRepository, UserRepository } from "./repository";
import { SESSION_COOKIE_CLEAR, sessionCookieFor } from "./session-cookie";

export class AuthService extends Context.Tag("AuthService")<
	AuthService,
	{
		/** One error for bad email AND bad password — no account enumeration. */
		login: (
			email: string,
			password: string,
		) => Effect.Effect<
			{ user: AuthUser; setCookie: string },
			UnauthorizedError | Error
		>;
		register: (input: {
			name: string;
			email: string;
			password: string;
		}) => Effect.Effect<
			{ user: AuthUser; setCookie: string },
			ConflictError | Error
		>;
		userByToken: (
			token: string | undefined,
		) => Effect.Effect<AuthUser, UnauthorizedError | Error>;
		logout: (
			token: string | undefined,
		) => Effect.Effect<{ ok: true; clearCookie: string }, Error>;
	}
>() {}

export const AuthServiceLive = Layer.effect(
	AuthService,
	Effect.gen(function* () {
		const sessions = yield* SessionRepository;
		const users = yield* UserRepository;

		return AuthService.of({
			login: (email, password) =>
				Effect.gen(function* () {
					const user = yield* users.findByEmail(email.trim().toLowerCase());
					const ok = user
						? bcryptjs.compareSync(password, user.passwordHash)
						: false;
					// Same error either way — no account enumeration.
					if (!user || !ok) {
						return yield* Effect.fail(
							new UnauthorizedError({ error: "Invalid email or password" }),
						);
					}
					const token = yield* sessions.create(user.id);
					return {
						user: { id: user.id, name: user.name, email: user.email },
						setCookie: sessionCookieFor(token),
					};
				}),
			register: (input) =>
				Effect.gen(function* () {
					const existing = yield* users.findByEmail(input.email);
					if (existing) {
						return yield* Effect.fail(
							new ConflictError({
								error: "An account with this email already exists",
							}),
						);
					}
					const id = crypto.randomUUID();
					yield* users.create({
						id,
						email: input.email,
						passwordHash: bcryptjs.hashSync(input.password, 10),
						name: input.name,
					});
					const token = yield* sessions.create(id);
					return {
						user: { id, name: input.name, email: input.email },
						setCookie: sessionCookieFor(token),
					};
				}),
			userByToken: (token) =>
				Effect.gen(function* () {
					const user = token ? yield* sessions.findUserByToken(token) : null;
					if (!user) {
						return yield* Effect.fail(
							new UnauthorizedError({ error: "Not authenticated" }),
						);
					}
					return user;
				}),
			logout: (token) =>
				Effect.gen(function* () {
					if (token) yield* sessions.deleteByToken(token);
					return { ok: true as const, clearCookie: SESSION_COOKIE_CLEAR };
				}),
		});
	}),
);
