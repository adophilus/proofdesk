import { type Kysely, sql } from "kysely";

/** Ticket evidence packs (phase 2c): one handoff artifact per attached turn. */
export const up = async (db: Kysely<unknown>): Promise<void> => {
	await sql`
		CREATE TABLE IF NOT EXISTS "ticket_evidence" (
			"id" TEXT PRIMARY KEY,
			"ticket_id" TEXT NOT NULL REFERENCES "tickets"("id") ON DELETE CASCADE,
			"turn_id" TEXT NOT NULL,
			"otel_trace_id" TEXT,
			"evidence_json" TEXT NOT NULL,
			"eval_json" TEXT,
			"screenshots_dir" TEXT,
			"created_at" TEXT NOT NULL DEFAULT (datetime('now'))
		)
	`.execute(db);

	await sql`
		CREATE INDEX IF NOT EXISTS "ticket_evidence_ticket_id_idx"
		ON "ticket_evidence" ("ticket_id")
	`.execute(db);
};

export const down = async (db: Kysely<unknown>): Promise<void> => {
	await sql`DROP TABLE IF EXISTS "ticket_evidence"`.execute(db);
};
