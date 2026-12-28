import { env, exports } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vite-plus/test";

const API_URL = "https://example.com";

interface ErrorResponse {
	status: string;
	message: string;
}

interface AuthResponse {
	status: string;
	user: {
		id: string;
		username: string;
		email: string;
	};
}

function extractSessionCookie(response: Response): string {
	const setCookie = response.headers.get("Set-Cookie");
	expect(setCookie).toBeTruthy();

	const cookieMatch = setCookie?.match(/chick_co_session=([^;]+)/);
	expect(cookieMatch).toBeTruthy();

	return `chick_co_session=${cookieMatch?.[1]}`;
}

beforeAll(async () => {
	await env.DB.prepare(`
		CREATE TABLE IF NOT EXISTS users (
			id TEXT PRIMARY KEY,
			username TEXT NOT NULL COLLATE NOCASE UNIQUE,
			email TEXT NOT NULL COLLATE NOCASE UNIQUE,
			password_hash TEXT NOT NULL,
			password_salt TEXT NOT NULL,
			created_at INTEGER NOT NULL DEFAULT (unixepoch()),
			updated_at INTEGER NOT NULL DEFAULT (unixepoch())
		)
	`).run();

	await env.DB.prepare(`
		CREATE TABLE IF NOT EXISTS sessions (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL,
			token_hash TEXT NOT NULL UNIQUE,
			expires_at INTEGER NOT NULL,
			created_at INTEGER NOT NULL DEFAULT (unixepoch()),
			revoked_at INTEGER,
			FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
		)
	`).run();

	await env.DB.prepare(`
		CREATE INDEX IF NOT EXISTS idx_sessions_user_id
		ON sessions(user_id)
	`).run();

	await env.DB.prepare(`
		CREATE INDEX IF NOT EXISTS idx_sessions_expires_at
		ON sessions(expires_at)
	`).run();
});

describe("Chick & Co API", () => {
	it("returns 404 for an unknown route", async () => {
		const response = await exports.default.fetch(`${API_URL}/unknown`);

		expect(response.status).toBe(404);

		const body = await response.json<ErrorResponse>();

		expect(body.status).toBe("error");
		expect(body.message).toBe("Route not found.");
	});

	it("rejects access to the current-user endpoint without a session", async () => {
		const response = await exports.default.fetch(`${API_URL}/api/auth/me`);

		expect(response.status).toBe(401);
	});

	it("handles registration, login, session validation and logout", async () => {
		const uniqueId = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
		const username = `test_${uniqueId}`;
		const email = `test_${uniqueId}@example.com`;
		const password = "TestPassword123!";

		// 1. Register a new account.
		const registerResponse = await exports.default.fetch(`${API_URL}/api/auth/register`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ username, email, password }),
		});

		expect(registerResponse.status).toBe(201);

		const registerBody = await registerResponse.json<AuthResponse>();

		expect(registerBody.status).toBe("success");
		expect(registerBody.user.username).toBe(username);
		expect(registerBody.user.email).toBe(email);

		// 2. Reject duplicate registration.
		const duplicateResponse = await exports.default.fetch(`${API_URL}/api/auth/register`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ username, email, password }),
		});

		expect(duplicateResponse.status).toBe(409);

		// 3. Reject an incorrect password.
		const wrongPasswordResponse = await exports.default.fetch(`${API_URL}/api/auth/login`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				identifier: username,
				password: "WrongPassword123!",
			}),
		});

		expect(wrongPasswordResponse.status).toBe(401);

		// 4. Login using the correct password.
		const loginResponse = await exports.default.fetch(`${API_URL}/api/auth/login`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ identifier: username, password }),
		});

		expect(loginResponse.status).toBe(200);

		const loginBody = await loginResponse.json<AuthResponse>();

		expect(loginBody.status).toBe("success");
		expect(loginBody.user.id).toBe(registerBody.user.id);

		// 5. Extract the session cookie.
		const sessionCookie = extractSessionCookie(loginResponse);

		// 6. Verify the authenticated session.
		const meResponse = await exports.default.fetch(`${API_URL}/api/auth/me`, {
			headers: { Cookie: sessionCookie },
		});

		expect(meResponse.status).toBe(200);

		const meBody = await meResponse.json<AuthResponse>();

		expect(meBody.status).toBe("success");
		expect(meBody.user.id).toBe(registerBody.user.id);

		// 7. Logout and revoke the session.
		const logoutResponse = await exports.default.fetch(`${API_URL}/api/auth/logout`, {
			method: "POST",
			headers: { Cookie: sessionCookie },
		});

		expect(logoutResponse.status).toBe(200);

		// 8. Verify the revoked session can no longer access the account.
		const afterLogoutResponse = await exports.default.fetch(`${API_URL}/api/auth/me`, {
			headers: { Cookie: sessionCookie },
		});

		expect(afterLogoutResponse.status).toBe(401);
	});

	it("keeps two users' authenticated sessions separate", async () => {
		const uniqueId = crypto.randomUUID().replaceAll("-", "").slice(0, 12);

		const userA = {
			username: `playerA_${uniqueId}`,
			email: `playerA_${uniqueId}@example.com`,
			password: "PlayerAPassword123!",
		};

		const userB = {
			username: `playerB_${uniqueId}`,
			email: `playerB_${uniqueId}@example.com`,
			password: "PlayerBPassword123!",
		};

		// 1. Register Player A.
		const registerA = await exports.default.fetch(`${API_URL}/api/auth/register`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(userA),
		});

		expect(registerA.status).toBe(201);

		const registerBodyA = await registerA.json<AuthResponse>();

		// 2. Register Player B.
		const registerB = await exports.default.fetch(`${API_URL}/api/auth/register`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(userB),
		});

		expect(registerB.status).toBe(201);

		const registerBodyB = await registerB.json<AuthResponse>();

		// 3. Confirm that the accounts have different IDs.
		expect(registerBodyA.user.id).not.toBe(registerBodyB.user.id);

		// 4. Login as Player A.
		const loginA = await exports.default.fetch(`${API_URL}/api/auth/login`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				identifier: userA.username,
				password: userA.password,
			}),
		});

		expect(loginA.status).toBe(200);

		const cookieA = extractSessionCookie(loginA);

		// 5. Login as Player B.
		const loginB = await exports.default.fetch(`${API_URL}/api/auth/login`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				identifier: userB.username,
				password: userB.password,
			}),
		});

		expect(loginB.status).toBe(200);

		const cookieB = extractSessionCookie(loginB);

		// 6. Verify Player A's session identifies Player A.
		const meA = await exports.default.fetch(`${API_URL}/api/auth/me`, {
			headers: { Cookie: cookieA },
		});

		expect(meA.status).toBe(200);

		const meBodyA = await meA.json<AuthResponse>();

		expect(meBodyA.user.id).toBe(registerBodyA.user.id);
		expect(meBodyA.user.username).toBe(userA.username);

		// 7. Verify Player B's session identifies Player B.
		const meB = await exports.default.fetch(`${API_URL}/api/auth/me`, {
			headers: { Cookie: cookieB },
		});

		expect(meB.status).toBe(200);

		const meBodyB = await meB.json<AuthResponse>();

		expect(meBodyB.user.id).toBe(registerBodyB.user.id);
		expect(meBodyB.user.username).toBe(userB.username);

		// 8. Confirm that neither session identifies the other user.
		expect(meBodyA.user.id).not.toBe(registerBodyB.user.id);
		expect(meBodyB.user.id).not.toBe(registerBodyA.user.id);
	});
});
