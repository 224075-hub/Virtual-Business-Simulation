import { env } from "cloudflare:workers";

const COOKIE_NAME = "chick_co_session";

export interface SessionUser {
	id: string;
	username: string;
	email: string;
}

function getCookie(request: Request, name: string): string | null {
	const cookieHeader = request.headers.get("Cookie");

	if (!cookieHeader) {
		return null;
	}

	for (const cookie of cookieHeader.split(";")) {
		const separator = cookie.indexOf("=");

		if (separator === -1) {
			continue;
		}

		const key = cookie.slice(0, separator).trim();
		const value = cookie.slice(separator + 1).trim();

		if (key === name) {
			return value;
		}
	}

	return null;
}

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes)
		.map((byte) => byte.toString(16).padStart(2, "0"))
		.join("");
}

async function hashSessionToken(token: string): Promise<string> {
	const encoded = new TextEncoder().encode(token);
	const digest = await crypto.subtle.digest("SHA-256", encoded);

	return bytesToHex(new Uint8Array(digest));
}

/**
 * Checks the player's session before allowing access
 * to a protected API endpoint.
 *
 * Returns the authenticated player when valid.
 * Returns a 401 Response when authentication fails.
 */
export async function requireUser(request: Request): Promise<SessionUser | Response> {
	const token = getCookie(request, COOKIE_NAME);

	if (!token) {
		return new Response(
			JSON.stringify({
				status: "error",
				message: "Authentication required.",
			}),
			{
				status: 401,
				headers: {
					"Content-Type": "application/json",
					"Cache-Control": "no-store",
				},
			},
		);
	}

	const tokenHash = await hashSessionToken(token);
	const now = Math.floor(Date.now() / 1000);

	const user = await env.DB.prepare(
		`SELECT users.id, users.username, users.email
         FROM sessions
         INNER JOIN users ON sessions.user_id = users.id
         WHERE sessions.token_hash = ?
           AND sessions.expires_at > ?
           AND sessions.revoked_at IS NULL
         LIMIT 1`,
	)
		.bind(tokenHash, now)
		.first<SessionUser>();

	if (!user) {
		return new Response(
			JSON.stringify({
				status: "error",
				message: "Authentication required.",
			}),
			{
				status: 401,
				headers: {
					"Content-Type": "application/json",
					"Cache-Control": "no-store",
				},
			},
		);
	}

	return user;
}
