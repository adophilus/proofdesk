import { HttpApi } from "@effect/platform";
import { AgentApi } from "./Agent";
import { AuthApi, AuthMeApi } from "./Auth";
import { SystemApi } from "./System";
import { TicketEvidenceApi } from "./TicketEvidence";
import { TicketsApi } from "./Tickets";

const Api = HttpApi.make("ProofDeskApi")
	.add(SystemApi)
	.add(AuthApi)
	.add(AuthMeApi)
	.add(TicketsApi)
	.add(TicketEvidenceApi)
	.add(AgentApi);

export default Api;
