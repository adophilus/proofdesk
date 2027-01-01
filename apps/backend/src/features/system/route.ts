import { HttpApiBuilder } from "@effect/platform";
import { Api } from "@proofdesk/api";
import { Effect } from "effect";

export const SystemApiLive = HttpApiBuilder.group(Api, "System", (handlers) =>
	handlers.handle("health", () => Effect.succeed({ ok: true })),
);
