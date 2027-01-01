import { Effect, Layer } from "effect";
import { HttpLive } from "./bootstrap";

Layer.launch(HttpLive).pipe(Effect.runPromise, (promise) =>
	promise.catch((error: unknown) => {
		console.error("Server failed to start:", error);
		process.exit(1);
	}),
);
