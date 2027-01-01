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
		/** Public (no user scoping) — the demo handoff surface. */
		findById: (id: string) => Effect.Effect<TicketRow | null, Error>;
		setStatus: (id: string, status: string) => Effect.Effect<void, Error>;
		insertEvidence: (row: {
			id: string;
			ticket_id: string;
			turn_id: string;
			otel_trace_id: string | null;
			evidence_json: string;
			eval_json: string | null;
			screenshots_dir: string | null;
		}) => Effect.Effect<void, Error>;
		findEvidenceByTicket: (
			ticketId: string,
		) => Effect.Effect<EvidenceRow | null, Error>;
	}
>() {}

export interface EvidenceRow {
	id: string;
	ticket_id: string;
	turn_id: string;
	otel_trace_id: string | null;
	evidence_json: string;
	eval_json: string | null;
	screenshots_dir: string | null;
	created_at: string;
}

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
			findById: (id) =>
				Effect.tryPromise({
					try: async () =>
						(await db
							.selectFrom("tickets")
							.selectAll()
							.where("id", "=", id)
							.executeTakeFirst()) ?? null,
					catch: (error) => error as Error,
				}),
			setStatus: (id, status) =>
				Effect.tryPromise({
					try: async () => {
						await db
							.updateTable("tickets")
							.set({ status })
							.where("id", "=", id)
							.execute();
					},
					catch: (error) => error as Error,
				}),
			insertEvidence: (row) =>
				Effect.tryPromise({
					try: async () => {
						await db
							.insertInto("ticket_evidence")
							.values({ ...row, created_at: sqlNow() })
							.execute();
					},
					catch: (error) => error as Error,
				}),
			findEvidenceByTicket: (ticketId) =>
				Effect.tryPromise({
					try: async () =>
						(await db
							.selectFrom("ticket_evidence")
							.selectAll()
							.where("ticket_id", "=", ticketId)
							.orderBy("created_at", "desc")
							.executeTakeFirst()) ?? null,
					catch: (error) => error as Error,
				}),
		});
	}),
);
