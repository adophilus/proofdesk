import { Context, Effect, Layer } from "effect";
import { KyselyClient } from "../database";
import { sqlNow } from "../database/sql-now";

export interface AuthUser {
	id: string;
	name: string;
	email: string;
}

/** Sessions: create/lookup/delete, resolving the user behind a valid token. */
export class SessionRepository extends Context.Tag("SessionRepository")<
	SessionRepository,
	{
		create: (userId: string) => Effect.Effect<string, Error>;
		findUserByToken: (token: string) => Effect.Effect<AuthUser | null, Error>;
		deleteByToken: (token: string) => Effect.Effect<void, Error>;
	}
>() {}

export const SessionRepositoryLive = Layer.effect(
	SessionRepository,
	Effect.gen(function* () {
		const db = yield* KyselyClient;

		return SessionRepository.of({
			create: (userId) =>
				Effect.tryPromise({
					try: async () => {
						const token = crypto.randomUUID();
						const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000)
							.toISOString()
							.slice(0, 19)
							.replace("T", " ");
						await db
							.insertInto("auth_sessions")
							.values({ token, user_id: userId, expires_at: expiresAt })
							.execute();
						return token;
					},
					catch: (error) => error as Error,
				}),
			findUserByToken: (token) =>
				Effect.tryPromise({
					try: async () => {
						const row = await db
							.selectFrom("auth_sessions")
							.innerJoin("users", "users.id", "auth_sessions.user_id")
							.where("auth_sessions.token", "=", token)
							.where("auth_sessions.expires_at", ">", sqlNow())
							.select(["users.id", "users.name", "users.email"])
							.executeTakeFirst();
						return row ?? null;
					},
					catch: (error) => error as Error,
				}),
			deleteByToken: (token) =>
				Effect.tryPromise({
					try: async () => {
						await db
							.deleteFrom("auth_sessions")
							.where("token", "=", token)
							.execute();
					},
					catch: (error) => error as Error,
				}),
		});
	}),
);

/** Users: lookup by email/id, creation (password hash stored, never returned). */
export class UserRepository extends Context.Tag("UserRepository")<
	UserRepository,
	{
		findByEmail: (
			email: string,
		) => Effect.Effect<(AuthUser & { passwordHash: string }) | null, Error>;
		findById: (id: string) => Effect.Effect<AuthUser | null, Error>;
		create: (input: {
			id: string;
			email: string;
			passwordHash: string;
			name: string;
		}) => Effect.Effect<void, Error>;
	}
>() {}

export const UserRepositoryLive = Layer.effect(
	UserRepository,
	Effect.gen(function* () {
		const db = yield* KyselyClient;

		return UserRepository.of({
			findByEmail: (email) =>
				Effect.tryPromise({
					try: async () => {
						const row = await db
							.selectFrom("users")
							.selectAll()
							.where("email", "=", email)
							.executeTakeFirst();
						return row
							? {
									id: row.id,
									name: row.name,
									email: row.email,
									passwordHash: row.password_hash,
								}
							: null;
					},
					catch: (error) => error as Error,
				}),
			findById: (id) =>
				Effect.tryPromise({
					try: async () => {
						const row = await db
							.selectFrom("users")
							.where("id", "=", id)
							.select(["id", "name", "email"])
							.executeTakeFirst();
						return row ?? null;
					},
					catch: (error) => error as Error,
				}),
			create: (input) =>
				Effect.tryPromise({
					try: async () => {
						await db
							.insertInto("users")
							.values({
								id: input.id,
								email: input.email,
								password_hash: input.passwordHash,
								name: input.name,
							})
							.execute();
					},
					catch: (error) => error as Error,
				}),
		});
	}),
);
