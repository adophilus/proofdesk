import { HttpApiBuilder } from "@effect/platform";
import { Api } from "@proofdesk/api";
import { Layer } from "effect";
import { AgentApiLive } from "./features/agent";
import { AuthApiLive, MeApiLive } from "./features/auth";
import { AuthenticationMiddlewareLive } from "./features/auth/middleware";
import {
	SessionRepositoryLive,
	UserRepositoryLive,
} from "./features/auth/repository";
import { AuthServiceLive } from "./features/auth/service";
import { SystemApiLive } from "./features/system";
import { TicketEvidenceApiLive } from "./features/ticket-evidence";
import { TicketsApiLive } from "./features/tickets";
import { TicketRepositoryLive } from "./features/tickets/repository";

export const ApiLive = HttpApiBuilder.api(Api).pipe(
	Layer.provide(AuthApiLive),
	Layer.provide(MeApiLive),
	Layer.provide(TicketsApiLive),
	Layer.provide(TicketEvidenceApiLive),
	Layer.provide(AgentApiLive),
	Layer.provide(SystemApiLive),
	// middleware re-adds the AuthService requirement, so it must be provided
	// BEFORE AuthServiceLive (Layer.provide flows backward in a pipe)
	Layer.provide(AuthenticationMiddlewareLive),
	Layer.provide(AuthServiceLive),
	Layer.provide(SessionRepositoryLive),
	Layer.provide(UserRepositoryLive),
	Layer.provide(TicketRepositoryLive),
);
