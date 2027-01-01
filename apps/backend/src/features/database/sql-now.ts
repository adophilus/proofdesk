/** SQLite datetime('now') format — no T, no zone. */
export const sqlNow = (): string =>
	new Date().toISOString().slice(0, 19).replace("T", " ");
