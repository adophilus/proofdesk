import { HttpApiGroup } from "@effect/platform";
import { NotFoundError, UnexpectedError } from "../common/errors";
import {
	CreateTicketWithEvidenceEndpoint,
	EvidencePackSchema,
	GetTicketEvidenceEndpoint,
} from "./endpoints";

export { EvidencePackSchema };

export const TicketEvidenceApi = HttpApiGroup.make("TicketEvidence")
	.add(CreateTicketWithEvidenceEndpoint)
	.add(GetTicketEvidenceEndpoint)
	.addError(NotFoundError, { status: 404 })
	.addError(UnexpectedError, { status: 500 });
