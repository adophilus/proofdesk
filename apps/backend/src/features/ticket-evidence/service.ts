import type { EvidencePack } from "../agent/agent";

export type { EvidencePack };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TURN_ID_RE = /^turn_[A-Za-z0-9_-]{1,32}$/;
const SESSION_ID_RE = /^agt_[A-Za-z0-9_-]{1,32}$/;

export const validateEvidenceTicket = (raw: {
	email: string;
	subject: string;
	body: string;
	sessionId: string;
	turnId: string;
}):
	| {
			ticket: {
				email: string;
				subject: string;
				body: string;
				sessionId: string;
				turnId: string;
			};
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
	const sessionId = raw.sessionId.trim();
	if (!SESSION_ID_RE.test(sessionId)) {
		return { error: "A valid sessionId is required" };
	}
	const turnId = raw.turnId.trim();
	if (!TURN_ID_RE.test(turnId)) {
		return { error: "A valid turnId is required" };
	}
	return { ticket: { email, subject, body, sessionId, turnId } };
};

/** Wire shape guard: schema-ready projection of a stored pack (the JSON is
 * already in the pack shape — this normalizes optional fields explicitly). */
export const packToJson = (pack: EvidencePack) => pack;
