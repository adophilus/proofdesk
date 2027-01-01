import { Context, Effect, Layer } from "effect";
import { KyselyClient } from "../database";
import { sqlNow } from "../database/sql-now";

export interface TicketRow {
	id: string;
	user_id: string | null;
	email: string;
	subject: string;
	body: string;
	status: string;
	created_at: string;
}

export class TicketRepository extends Context.Tag("TicketRepository")<
	TicketRepository,
	{
		insert: (row: Omit<TicketRow, "created_at">) => Effect.Effect<void, Error>;
		listByUser: (userId: string) => Effect.Effect<TicketRow[], Error>;
		findByIdAndUser: (
			id: string,
			userId: string,
		) => Effect.Effect<TicketRow | null, Error>;
	}
>() {}

export const TicketRepositoryLive = Layer.effect(
	TicketRepository,
	Effect.gen(function* () {
		const db = yield* KyselyClient;

		return TicketRepository.of({
			insert: (row) =>
				Effect.tryPromise({
					try: async () => {
						await db
							.insertInto("tickets")
							.values({ ...row, created_at: sqlNow() })
							.execute();
					},
					catch: (error) => error as Error,
				}),
			listByUser: (userId) =>
				Effect.tryPromise({
					try: async () =>
						db
							.selectFrom("tickets")
							.selectAll()
							.where("user_id", "=", userId)
							.orderBy("created_at", "desc")
							.execute(),
					catch: (error) => error as Error,
				}),
			findByIdAndUser: (id, userId) =>
				Effect.tryPromise({
					try: async () =>
						(await db
							.selectFrom("tickets")
							.selectAll()
							.where("id", "=", id)
							.where("user_id", "=", userId)
							.executeTakeFirst()) ?? null,
					catch: (error) => error as Error,
				}),
		});
	}),
);
