import { Schema } from "effect";

/**
 * Error bodies keep the legacy Hono wire shape: a single `error` string field.
 * (The frontend reads `data.error` verbatim; the `_tag` discriminant HttpApi
 * adds on the wire is additive and harmless to the client.)
 */

export class BadRequestError extends Schema.TaggedError<BadRequestError>()(
	"BadRequestError",
	{ error: Schema.String },
) {}

export class UnauthorizedError extends Schema.TaggedError<UnauthorizedError>()(
	"UnauthorizedError",
	{ error: Schema.String },
) {}

export class NotFoundError extends Schema.TaggedError<NotFoundError>()(
	"NotFoundError",
	{ error: Schema.String },
) {}

export class ConflictError extends Schema.TaggedError<ConflictError>()(
	"ConflictError",
	{ error: Schema.String },
) {}

export class UnexpectedError extends Schema.TaggedError<UnexpectedError>()(
	"UnexpectedError",
	{ error: Schema.String },
) {}
