import { HttpApiGroup } from "@effect/platform";
import { AuthenticationMiddleware } from "../Auth/middleware";
import {
	NotFoundError,
	UnauthorizedError,
	UnexpectedError,
} from "../common/errors";
import {
	CreateTicketEndpoint,
	GetTicketEndpoint,
	ListTicketsEndpoint,
} from "./endpoints";

export const TicketsApi = HttpApiGroup.make("Tickets")
	.add(CreateTicketEndpoint)
	.add(ListTicketsEndpoint)
	.add(GetTicketEndpoint)
	.addError(UnauthorizedError, { status: 401 })
	.addError(NotFoundError, { status: 404 })
	.addError(UnexpectedError, { status: 500 })
	.middleware(AuthenticationMiddleware);
