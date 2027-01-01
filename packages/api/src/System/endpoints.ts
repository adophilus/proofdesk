import { HttpApiEndpoint } from "@effect/platform";
import { Schema } from "effect";

export const HealthEndpoint = HttpApiEndpoint.get(
	"health",
	"/health",
).addSuccess(Schema.Struct({ ok: Schema.Literal(true) }));
