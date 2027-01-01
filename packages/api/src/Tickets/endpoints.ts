import { HttpApiEndpoint } from "@effect/platform";
import { Schema } from "effect";

export const TicketSchema = Schema.Struct({
	id: Schema.String,
	email: Schema.String,
	subject: Schema.String,
	body: Schema.String,
	status: Schema.String,
	createdAt: Schema.String,
});

export const CreateTicketPayload = Schema.Struct({
	email: Schema.String,
	subject: Schema.String,
	body: Schema.String,
});

export const CreateTicketEndpoint = HttpApiEndpoint.post(
	"createTicket",
	"/api/tickets",
)
	.setPayload(CreateTicketPayload)
	.addSuccess(Schema.Struct({ ticket: TicketSchema }), { status: 201 });

export const ListTicketsEndpoint = HttpApiEndpoint.get(
	"listTickets",
	"/api/tickets",
).addSuccess(Schema.Struct({ tickets: Schema.Array(TicketSchema) }));

export const GetTicketEndpoint = HttpApiEndpoint.get(
	"getTicket",
	"/api/tickets/:id",
)
	.setPath(Schema.Struct({ id: Schema.String }))
	.addSuccess(Schema.Struct({ ticket: TicketSchema }));
