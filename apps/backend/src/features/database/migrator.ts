import { promises as fs } from "node:fs";
import * as path from "node:path";
import type { Kysely } from "kysely";
import { FileMigrationProvider, Migrator } from "kysely";
import type { DB } from "./tables";

export const createKyselyMigrator = (
	client: Kysely<DB>,
	folder: string,
): Migrator =>
	new Migrator({
		db: client,
		provider: new FileMigrationProvider({
			fs,
			path,
			migrationFolder: new URL(
				path.join(process.cwd(), folder),
				import.meta.url,
			).pathname,
		}),
	});
