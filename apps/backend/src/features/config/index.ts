import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Context, Effect, Layer } from "effect";

const here = dirname(fileURLToPath(import.meta.url));

export interface AppConfigService {
	readonly port: number;
	readonly dbPath: string;
}

export class AppConfig extends Context.Tag("AppConfig")<
	AppConfig,
	AppConfigService
>() {}

export const AppConfigLive = Layer.effect(
	AppConfig,
	Effect.succeed({
		port: Number(process.env.PORT ?? 3020),
		dbPath:
			process.env.DB_PATH ?? join(here, "..", "..", "data", "proofdesk.db"),
	}),
);
