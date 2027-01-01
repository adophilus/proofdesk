import { HttpApiEndpoint, HttpApiGroup } from "@effect/platform";
import { Schema } from "effect";

/** One verification check that ran against the product (webapp harness). */
export const EvidenceCheckSchema = Schema.Struct({
	name: Schema.String,
	viewport: Schema.String,
	verdict: Schema.String,
	screenshotPath: Schema.NullOr(Schema.String),
	detail: Schema.String,
});

/** Code-scan finding (file:line + snippet + why it matters). */
export const CodeFindingSchema = Schema.Struct({
	file: Schema.String,
	line: Schema.Number,
	snippet: Schema.String,
	relevance: Schema.String,
});

/** The groundedness gate outcome recorded for the turn. */
export const EvalOutcomeSchema = Schema.Struct({
	evalName: Schema.String,
	score: Schema.Number,
	threshold: Schema.Number,
	verdict: Schema.String,
	reason: Schema.String,
	localScore: Schema.Number,
	judgeSource: Schema.String,
	violations: Schema.Array(Schema.String),
});

/**
 * Full evidence pack attached to a ticket — the handoff artifact.
 * Wire shape mirrors `EvidencePack` in apps/backend features/agent/agent.ts.
 */
export const EvidencePackSchema = Schema.Struct({
	turnId: Schema.String,
	report: Schema.String,
	plan: Schema.Array(Schema.String),
	checks: Schema.Array(EvidenceCheckSchema),
	consoleErrors: Schema.Array(Schema.String),
	codeFindings: Schema.Array(CodeFindingSchema),
	draftReply: Schema.String,
	finalReply: Schema.String,
	eval: Schema.NullOr(EvalOutcomeSchema),
	traceIds: Schema.Struct({
		run: Schema.NullOr(Schema.String),
		otel: Schema.NullOr(Schema.String),
	}),
	createdAt: Schema.String,
});

export const CreateTicketWithEvidencePayload = Schema.Struct({
	email: Schema.String,
	subject: Schema.String,
	body: Schema.String,
	/** agent session that produced the report turn */
	sessionId: Schema.String,
	/** the turn whose evidence gets attached */
	turnId: Schema.String,
});

export const CreateTicketWithEvidenceEndpoint = HttpApiEndpoint.post(
	"createTicketWithEvidence",
	"/api/tickets/evidence",
)
	.setPayload(CreateTicketWithEvidencePayload)
	.addSuccess(
		Schema.Struct({
			ticket: Schema.Struct({
				id: Schema.String,
				subject: Schema.String,
				status: Schema.String,
			}),
			evidenceAttached: Schema.Boolean,
		}),
		{ status: 201 },
	);

export const GetTicketEvidenceEndpoint = HttpApiEndpoint.get(
	"getTicketEvidence",
	"/api/tickets/:id/evidence",
)
	.setPath(Schema.Struct({ id: Schema.String }))
	.addSuccess(
		Schema.Struct({
			ticket: Schema.Struct({
				id: Schema.String,
				email: Schema.String,
				subject: Schema.String,
				body: Schema.String,
				status: Schema.String,
				createdAt: Schema.String,
			}),
			evidence: Schema.NullOr(EvidencePackSchema),
		}),
	);

/**
 * PUBLIC group (no auth middleware) — the demo handoff surface. Screenshots
 * ride a separate raw route under /api/evidence/* owned by the Agent group.
 */
export const TicketEvidenceApi = HttpApiGroup.make("TicketEvidence")
	.add(CreateTicketWithEvidenceEndpoint)
	.add(GetTicketEvidenceEndpoint);
