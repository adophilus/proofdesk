import type { Generated } from "kysely";

export interface UsersTable {
	id: string;
	email: string;
	password_hash: string;
	name: string;
	created_at: Generated<string>;
}

export interface AuthSessionsTable {
	token: string;
	user_id: string;
	created_at: Generated<string>;
	expires_at: string;
}

export interface TicketsTable {
	id: string;
	user_id: string | null;
	email: string;
	subject: string;
	body: string;
	status: string;
	created_at: Generated<string>;
}

export interface DB {
	users: UsersTable;
	auth_sessions: AuthSessionsTable;
	tickets: TicketsTable;
	ticket_evidence: TicketEvidenceTable;
}

export interface TicketEvidenceTable {
	id: string;
	ticket_id: string;
	turn_id: string;
	otel_trace_id: string | null;
	evidence_json: string;
	eval_json: string | null;
	screenshots_dir: string | null;
	created_at: string;
}
