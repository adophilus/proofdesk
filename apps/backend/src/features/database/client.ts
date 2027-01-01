import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { Kysely, SqliteDialect, sql } from "kysely";
import type { DB } from "./tables";

export const getCreateRawSqliteKyselyOptions = (url: string) => {
	const dbDir = dirname(url);
	if (!existsSync(dbDir)) {
		mkdirSync(dbDir, { recursive: true });
	}

	const database = new Database(url);

	const dialect = new SqliteDialect({ database });

	return { dialect };
};

export const createRawSqliteKyselyClient = async (
	url: string,
): Promise<Kysely<DB>> => {
	const client = new Kysely<DB>(getCreateRawSqliteKyselyOptions(url));

	await sql`PRAGMA journal_mode = WAL;`.execute(client);
	await sql`PRAGMA busy_timeout = 5000;`.execute(client);
	await sql`PRAGMA synchronous = NORMAL;`.execute(client);
	await sql`PRAGMA foreign_keys = ON;`.execute(client);

	return client;
};
