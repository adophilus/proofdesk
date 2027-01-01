import { type Kysely, sql } from "kysely";

/** Initial schema: users + auth sessions + support tickets. Idempotent. */
export const up = async (db: Kysely<unknown>): Promise<void> => {
	await sql`
		CREATE TABLE IF NOT EXISTS "users" (
			"id" TEXT PRIMARY KEY,
			"email" TEXT NOT NULL UNIQUE,
			"password_hash" TEXT NOT NULL,
			"name" TEXT NOT NULL,
			"created_at" TEXT NOT NULL DEFAULT (datetime('now'))
		)
	`.execute(db);

	await sql`
		CREATE TABLE IF NOT EXISTS "auth_sessions" (
			"token" TEXT PRIMARY KEY,
			"user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
			"created_at" TEXT NOT NULL DEFAULT (datetime('now')),
			"expires_at" TEXT NOT NULL
		)
	`.execute(db);

	await sql`
		CREATE TABLE IF NOT EXISTS "tickets" (
			"id" TEXT PRIMARY KEY,
			"user_id" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
			"email" TEXT NOT NULL,
			"subject" TEXT NOT NULL,
			"body" TEXT NOT NULL,
			"status" TEXT NOT NULL DEFAULT 'open',
			"created_at" TEXT NOT NULL DEFAULT (datetime('now'))
		)
	`.execute(db);
};

export const down = async (db: Kysely<unknown>): Promise<void> => {
	await sql`DROP TABLE IF EXISTS "tickets"`.execute(db);
	await sql`DROP TABLE IF EXISTS "auth_sessions"`.execute(db);
	await sql`DROP TABLE IF EXISTS "users"`.execute(db);
};
