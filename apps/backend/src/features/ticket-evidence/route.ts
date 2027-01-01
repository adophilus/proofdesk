import { HttpApiBuilder } from "@effect/platform";
import { Api, NotFoundError, UnexpectedError } from "@proofdesk/api";
import { Effect } from "effect";
import { nanoid } from "nanoid";
import { findEvidencePack } from "../agent/agent";
import { TicketRepository } from "../tickets/repository";
import { ticketJson } from "../tickets/service";
import {
	type EvidencePack,
	packToJson,
	validateEvidenceTicket,
} from "./service";

/**
 * PUBLIC handoff surface (no auth middleware — demo simplicity, documented):
 * - POST /api/tickets/evidence  — create a ticket + attach a turn's evidence pack
 * - GET  /api/tickets/:id/evidence — the handoff artifact (ticket + evidence)
 */
export const TicketEvidenceApiLive = HttpApiBuilder.group(
	Api,
	"TicketEvidence",
	(handlers) =>
		handlers
			.handle("createTicketWithEvidence", ({ payload }) =>
				Effect.gen(function* () {
					const repo = yield* TicketRepository;
					const { ticket, error } = validateEvidenceTicket(payload);
					if (error || !ticket) {
						return yield* Effect.fail(
							new UnexpectedError({ error: error ?? "Invalid ticket" }),
						);
					}
					const pack = findEvidencePack(ticket.sessionId, ticket.turnId);
					if (!pack) {
						return yield* Effect.fail(
							new UnexpectedError({
								error:
									"Evidence not available for that session/turn — the turn may still be running or the session expired. Wait for the done event, then retry.",
							}),
						);
					}
					const id = `tkt_${nanoid(12)}`;
					yield* repo
						.insert({
							id,
							user_id: null,
							email: ticket.email,
							subject: ticket.subject,
							body: ticket.body,
							status: "open",
						})
						.pipe(
							Effect.mapError(
								(err) => new UnexpectedError({ error: err.message }),
							),
						);
					const evId = `tev_${nanoid(12)}`;
					const screenshotsDir = pack.checks.some(
						(c) => c.screenshotPath !== null,
					)
						? `evidence/${pack.turnId}`
						: null;
					yield* repo
						.insertEvidence({
							id: evId,
							ticket_id: id,
							turn_id: pack.turnId,
							otel_trace_id: pack.traceIds.otel,
							evidence_json: JSON.stringify(pack),
							eval_json: pack.eval ? JSON.stringify(pack.eval) : null,
							screenshots_dir: screenshotsDir,
						})
						.pipe(
							Effect.mapError(
								(err) => new UnexpectedError({ error: err.message }),
							),
						);
					// the ticket is now triaged — evidence attached
					yield* repo
						.setStatus(id, "triaged")
						.pipe(
							Effect.mapError(
								(err) => new UnexpectedError({ error: err.message }),
							),
						);
					return {
						ticket: { id, subject: ticket.subject, status: "triaged" },
						evidenceAttached: true,
					};
				}),
			)
			.handle("getTicketEvidence", ({ path }) =>
				Effect.gen(function* () {
					const repo = yield* TicketRepository;
					const row = yield* repo
						.findById(path.id)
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
					const pack: EvidencePack | null = evRow
						? (JSON.parse(evRow.evidence_json) as EvidencePack)
						: null;
					return {
						ticket: ticketJson(row),
						evidence: pack ? packToJson(pack) : null,
					};
				}),
			),
);
