/** Cookie wire format lives here — one place, used by all auth handlers. */
export const SESSION_COOKIE = "proofdesk_session";
const SESSION_DAYS = 30;

export const sessionCookieFor = (token: string): string =>
	`proofdesk_session=${token}; Path=/; Max-Age=${SESSION_DAYS * 24 * 3600}; HttpOnly; SameSite=Lax`;

export const SESSION_COOKIE_CLEAR = "proofdesk_session=; Path=/; Max-Age=0";
