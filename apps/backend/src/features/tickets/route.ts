import { HttpApiBuilder } from "@effect/platform";
import {
	Api,
	CurrentUser,
	NotFoundError,
	UnexpectedError,
} from "@proofdesk/api";
import { Effect } from "effect";
import { nanoid } from "nanoid";
import type { EvidencePack } from "../agent/agent";
import { TicketRepository } from "./repository";
import { ticketJson, validateTicket } from "./service";

export const TicketsApiLive = HttpApiBuilder.group(Api, "Tickets", (handlers) =>
	handlers
		.handle("createTicket", ({ payload }) =>
			Effect.gen(function* () {
				const user = yield* CurrentUser;
				const repo = yield* TicketRepository;
				const { ticket, error } = validateTicket(payload);
				if (error || !ticket) {
					return yield* Effect.fail(
						new UnexpectedError({ error: error ?? "Invalid ticket" }),
					);
				}
				const id = `tkt_${nanoid(12)}`;
				const row = {
					id,
					user_id: user.id,
					email: ticket.email,
					subject: ticket.subject,
					body: ticket.body,
					status: "open",
				};
				yield* repo
					.insert(row)
					.pipe(
						Effect.mapError(
							(err) => new UnexpectedError({ error: err.message }),
						),
					);
				return {
					ticket: ticketJson({ ...row, created_at: new Date().toISOString() }),
				};
			}),
		)
		.handle("listTickets", () =>
			Effect.gen(function* () {
				const user = yield* CurrentUser;
				const repo = yield* TicketRepository;
				const rows = yield* repo
					.listByUser(user.id)
					.pipe(
						Effect.mapError(
							(err) => new UnexpectedError({ error: err.message }),
						),
					);
				return { tickets: rows.map(ticketJson) };
			}),
		)
		.handle("getTicket", ({ path }) =>
			Effect.gen(function* () {
				const user = yield* CurrentUser;
				const repo = yield* TicketRepository;
				const row = yield* repo
					.findByIdAndUser(path.id, user.id)
					.pipe(
						Effect.mapError(
							(err) => new UnexpectedError({ error: err.message }),
						),
					);
				if (!row) {
					return yield* Effect.fail(
						new NotFoundError({ error: "Ticket not found" }),
					);
				}
				const evRow = yield* repo
					.findEvidenceByTicket(path.id)
					.pipe(
						Effect.mapError(
							(err) => new UnexpectedError({ error: err.message }),
						),
					);
				const evidence = evRow
					? (JSON.parse(evRow.evidence_json) as EvidencePack)
					: null;
				return { ticket: ticketJson(row), evidence };
			}),
		),
);
