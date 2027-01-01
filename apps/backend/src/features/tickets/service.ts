import type { TicketRow } from "./repository";

export type { TicketRow };

export interface TicketJson {
	id: string;
	email: string;
	subject: string;
	body: string;
	status: string;
	createdAt: string;
}

export const ticketJson = (row: TicketRow): TicketJson => ({
	id: row.id,
	email: row.email,
	subject: row.subject,
	body: row.body,
	status: row.status,
	createdAt: row.created_at,
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validate a new support ticket. Returns the normalized input or an error. */
export const validateTicket = (raw: {
	email: string;
	subject: string;
	body: string;
}):
	| {
			ticket: { email: string; subject: string; body: string };
			error?: undefined;
	  }
	| {
			ticket?: undefined;
			error: string;
	  } => {
	const email = raw.email.trim().toLowerCase();
	if (!email || !EMAIL_RE.test(email) || email.length > 160) {
		return { error: "A valid email is required" };
	}
	const subject = raw.subject.trim();
	if (!subject || subject.length > 150) {
		return { error: "Subject is required (max 150 chars)" };
	}
	const body = raw.body.trim();
	if (!body || body.length > 5000) {
		return { error: "Description is required (max 5000 chars)" };
	}
	return { ticket: { email, subject, body } };
};
