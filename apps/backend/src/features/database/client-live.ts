import { Context, Effect, Layer } from "effect";
import type { Kysely } from "kysely";
import { AppConfig } from "../config";
import { createRawSqliteKyselyClient } from "./client";
import { createKyselyMigrator } from "./migrator";
import type { DB } from "./tables";

export class KyselyClient extends Context.Tag("KyselyClient")<
	KyselyClient,
	Kysely<DB>
>() {}

/**
 * Builds the client and applies pending migrations before the server starts
 * serving — same guarantee the old `runMigrations()` call gave at boot.
 */
export const SqliteKyselyClientLive = Layer.unwrapEffect(
	Effect.gen(function* () {
		const config = yield* AppConfig;

		const client = yield* Effect.tryPromise({
			try: () => createRawSqliteKyselyClient(config.dbPath),
			catch: (error) =>
				new Error(
					`Failed to open SQLite database: ${(error as Error).message}`,
				),
		});

		const migrator = createKyselyMigrator(
			client,
			"src/features/database/migrations",
		);
		yield* Effect.tryPromise({
			try: async () => {
				const { error } = await migrator.migrateToLatest();
				if (error) throw error;
			},
			catch: (error) =>
				new Error(`Migration failed: ${(error as Error).message}`),
		});

		return Layer.succeed(KyselyClient, client);
	}),
);
