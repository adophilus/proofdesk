import { createServer } from "node:http";
import { HttpApiBuilder, HttpMiddleware, HttpServer } from "@effect/platform";
import { NodeHttpServer } from "@effect/platform-node";
import { Effect, Layer } from "effect";
import { ApiLive } from "./app";
import { AuthenticationMiddlewareLive } from "./features/auth/middleware";
import {
	SessionRepositoryLive,
	UserRepositoryLive,
} from "./features/auth/repository";
import { AuthServiceLive } from "./features/auth/service";
import { AppConfigLive } from "./features/config";
import { SqliteKyselyClientLive } from "./features/database";
import { TicketRepositoryLive } from "./features/tickets/repository";

// PORT stays env-read here (not via AppConfig): withLogAddress needs the
// HttpServer this layer provides, and Layer.provide in a pipe only flows
// backward — a later stage can't satisfy an earlier one.
const NodeServerLive = Layer.unwrapEffect(
	Effect.succeed(
		NodeHttpServer.layer(createServer, {
			port: Number(process.env.PORT ?? 3020),
			host: "127.0.0.1",
		}),
	),
);

// Dev origins allowed cross-origin (webapp :3021 → API :3020, no vite proxy).
// Comma-separated; also accepts production origins via env.
const allowedOrigins = (process.env.FRONTEND_ORIGIN ?? "http://localhost:3021")
	.split(",")
	.map((origin) => origin.trim())
	.filter(Boolean);

export const HttpLive = HttpApiBuilder.serve(HttpMiddleware.logger).pipe(
	Layer.provide(
		HttpApiBuilder.middlewareCors({
			credentials: true,
			allowedOrigins,
			allowedMethods: ["GET", "POST", "DELETE", "OPTIONS"],
			allowedHeaders: ["content-type"],
		}),
	),
	Layer.provide(ApiLive),
	Layer.provide(AuthenticationMiddlewareLive),
	Layer.provide(AuthServiceLive),
	Layer.provide(SessionRepositoryLive),
	Layer.provide(UserRepositoryLive),
	// before TicketRepositoryLive: Layer.provide flows backward in the pipe, so a
	// layer must come BEFORE what feeds it. Runtime-only check — the terminal
	// cast below erases unsatisfied requirements from typecheck.
	Layer.provide(TicketRepositoryLive),
	Layer.provide(SqliteKyselyClientLive),
	Layer.provide(AppConfigLive),
	HttpServer.withLogAddress,
	// last, so its HttpServer provision flows back to withLogAddress + serve
	Layer.provide(NodeServerLive),
	// Auth/Agent groups use handleRaw endpoints (cookie + SSE escape hatch),
	// which keeps their ToService requirement type deferred — no amount of
	// provides removes it at the type level. The runtime graph above IS fully
	// closed, so assert it: this cast is the documented escape hatch.
) as unknown as Layer.Layer<never, never>;
