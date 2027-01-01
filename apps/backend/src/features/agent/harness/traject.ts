/**
 * Minimal TrajectDB query client (OTel trajectory store).
 *
 * Used to resolve the OTel W3C trace id for a finished agent turn — omega's
 * `RunOutput.traceId` is NOT the OTel id TrajectDB stores, and the evidence
 * pack (phase 2c) needs the join key. Query API: POST /api/v1/query.
 */

const BASE_URL = process.env.TRAJECTDB_URL?.trim() || "http://127.0.0.1:4318";

const ROOT_SPAN = "proofdesk-frontline-agent.run";

export interface TrajectQueryResult {
	columns: string[];
	rows: Record<string, unknown>[];
}

export async function trajectQuery(query: string): Promise<TrajectQueryResult> {
	const res = await fetch(`${BASE_URL}/api/v1/query`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ query }),
	});
	if (!res.ok) {
		throw new Error(
			`TrajectDB query failed (${res.status}): ${await res.text()}`,
		);
	}
	const body = (await res.json()) as {
		columns: string[];
		rows: Record<string, unknown>[] | null;
	};
	return { columns: body.columns, rows: body.rows ?? [] };
}

/**
 * Resolve the OTel trace id for the turn that started at `turnStartNs`.
 * Matches the newest root-agent span at-or-after the turn start, which keeps
 * concurrent sessions from cross-contaminating lookups.
 */
export async function resolveOtelTraceId(
	turnStartNs: bigint,
): Promise<string | null> {
	// omega's OTLP export lands shortly AFTER runAgent resolves — poll briefly
	const attempts = 6;
	for (let i = 0; i < attempts; i++) {
		try {
			const { rows } = await trajectQuery(
				`SELECT trace_id, start_ns FROM spans WHERE name = '${ROOT_SPAN}' AND start_ns >= ${turnStartNs} ORDER BY start_ns DESC LIMIT 1`,
			);
			const row = rows[0];
			const id = typeof row?.trace_id === "string" ? row.trace_id : null;
			if (id) return id;
		} catch {
			// evidence-pack join is best-effort; a missing id must not fail the turn
		}
		if (i < attempts - 1) await new Promise((r) => setTimeout(r, 1000));
	}
	return null;
}
