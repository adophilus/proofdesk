import { HttpApiGroup } from "@effect/platform";
import {
	CreateSessionEndpoint,
	DeleteSessionEndpoint,
	EvidenceFileEndpoint,
	PromptEndpoint,
	SessionLivenessEndpoint,
	StreamEndpoint,
} from "./endpoints";

export const AgentApi = HttpApiGroup.make("Agent")
	.add(CreateSessionEndpoint)
	.add(PromptEndpoint)
	.add(StreamEndpoint)
	.add(SessionLivenessEndpoint)
	.add(DeleteSessionEndpoint)
	.add(EvidenceFileEndpoint);
