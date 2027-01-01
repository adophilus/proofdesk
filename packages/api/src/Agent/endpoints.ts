import { HttpApiEndpoint } from "@effect/platform";
import { Schema } from "effect";

/**
 * Declared for routing + request typing only — every Agent handler is
 * `handleRaw` (see backend route.ts for why), so response bodies are built
 * directly.
 */
export const CreateSessionEndpoint = HttpApiEndpoint.post(
	"createSession",
	"/api/agent/session",
).addSuccess(Schema.Struct({ sessionId: Schema.String }));

export const PromptEndpoint = HttpApiEndpoint.post(
	"prompt",
	"/api/agent/prompt/:id",
)
	.setPath(Schema.Struct({ id: Schema.String }))
	.setPayload(Schema.Struct({ message: Schema.String }))
	.addSuccess(Schema.Struct({ ok: Schema.Literal(true) }));

export const StreamEndpoint = HttpApiEndpoint.get(
	"stream",
	"/api/agent/stream/:id",
).setPath(Schema.Struct({ id: Schema.String }));

export const SessionLivenessEndpoint = HttpApiEndpoint.get(
	"sessionLiveness",
	"/api/agent/session/:id",
).setPath(Schema.Struct({ id: Schema.String }));

export const DeleteSessionEndpoint = HttpApiEndpoint.del(
	"deleteSession",
	"/api/agent/session/:id",
).setPath(Schema.Struct({ id: Schema.String }));

/**
 * Screenshot evidence file (PNG) — raw-served by the Agent group's handleRaw
 * handler (binary bodies don't fit the schema-encoded surface).
 * Path params are strictly validated server-side (no traversal).
 */
export const EvidenceFileEndpoint = HttpApiEndpoint.get(
	"evidenceFile",
	"/api/evidence/:turnId/:file",
).setPath(Schema.Struct({ turnId: Schema.String, file: Schema.String }));
