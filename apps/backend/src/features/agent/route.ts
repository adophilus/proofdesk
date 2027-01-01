import {
	HttpApiBuilder,
	HttpServerRequest,
	HttpServerResponse,
} from "@effect/platform";
import { Api } from "@proofdesk/api";
import { Effect, Stream } from "effect";
import {
	type AgentSession,
	createAgentSession,
	disposeSession,
	promptAgent,
	sessions,
} from "./agent";

const encoder = new TextEncoder();
const sseChunk = (e: { event: string; data: unknown }): Uint8Array =>
	encoder.encode(`event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`);

const notFound = () =>
	HttpServerResponse.unsafeJson({ error: "Unknown session" }, { status: 404 });

const findSession = (id: string): AgentSession | undefined =>
	sessions.get(id) as AgentSession | undefined;

/**
 * The Agent group stays on a raw handler surface (documented escape hatch):
 * the SSE stream endpoint can't be expressed as a schema-encoded success.
 */
export const AgentApiLive = HttpApiBuilder.group(Api, "Agent", (handlers) =>
	handlers
		.handleRaw("createSession", () =>
			Effect.sync(() =>
				HttpServerResponse.unsafeJson({ sessionId: createAgentSession().id }),
			),
		)
		.handleRaw("prompt", ({ path }) =>
			Effect.gen(function* () {
				const s = findSession(path.id);
				if (!s) return notFound();
				const request = yield* HttpServerRequest.HttpServerRequest;
				const body = (yield* request.json.pipe(
					Effect.catchAll(() => Effect.succeed({} as Record<string, unknown>)),
				)) as { message?: string };
				const message = body.message?.trim();
				if (!message) {
					return HttpServerResponse.unsafeJson(
						{ error: "message is required" },
						{ status: 400 },
					);
				}
				const res = promptAgent(s, message);
				if (!res.ok) {
					return HttpServerResponse.unsafeJson(
						{ error: res.error },
						{ status: 409 },
					);
				}
				// events flow to SSE subscribers; the promise can't reject
				// (promptAgent forwards failures as "error" events)
				void res.done;
				return HttpServerResponse.unsafeJson({ ok: true });
			}),
		)
		.handleRaw("stream", ({ path }) =>
			Effect.gen(function* () {
				const s = findSession(path.id);
				if (!s) return notFound();

				const stream = Stream.asyncPush<Uint8Array>((emit) =>
					Effect.gen(function* () {
						// replay buffer so a stream opened after `prompt` still sees everything
						for (const e of s.buffer) emit.single(sseChunk(e));
						const push = (e: { event: string; data: unknown }) =>
							emit.single(sseChunk(e));
						s.subs.add(push);
						return Effect.sync(() => {
							s.subs.delete(push);
						});
					}),
				);

				return HttpServerResponse.stream(stream, {
					headers: {
						"content-type": "text/event-stream",
						"cache-control": "no-cache",
						connection: "keep-alive",
					},
				});
			}),
		)
		.handleRaw("sessionLiveness", ({ path }) =>
			Effect.sync(() =>
				HttpServerResponse.unsafeJson({ alive: sessions.has(path.id) }),
			),
		)
		.handleRaw("deleteSession", ({ path }) =>
			Effect.sync(() => {
				const s = findSession(path.id);
				if (s) disposeSession(s);
				return HttpServerResponse.unsafeJson({ ok: true });
			}),
		),
);
