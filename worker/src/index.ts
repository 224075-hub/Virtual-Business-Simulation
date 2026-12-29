import { env } from "cloudflare:workers";
import { requireUser } from "./requireUser";
import type { SessionUser } from "./requireUser";

const PBKDF2_ITERATIONS = 310_000;
const SESSION_DURATION = 7 * 24 * 60 * 60;
const COOKIE_NAME = "chick_co_session";

const ALLOWED_ORIGINS = new Set(["http://localhost:5173"]);

interface User {
	id: string;
	username: string;
	email: string;
	password_hash: string;
	password_salt: string;
	created_at: number;
}

interface AuthRequest {
	username?: string;
	email?: string;
	identifier?: string;
	password?: string;
}

function jsonResponse(data: object, status = 200, headers?: HeadersInit): Response {
	const responseHeaders = new Headers(headers);
	responseHeaders.set("Content-Type", "application/json");
	responseHeaders.set("Cache-Control", "no-store");

	return new Response(JSON.stringify(data), {
		status,
		headers: responseHeaders,
	});
}

function corsResponse(response: Response, origin: string | null): Response {
	if (!origin || !ALLOWED_ORIGINS.has(origin)) {
		return response;
	}

	const headers = new Headers(response.headers);
	headers.set("Access-Control-Allow-Origin", origin);
	headers.set("Access-Control-Allow-Credentials", "true");
	headers.set("Vary", "Origin");

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

function randomToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(32));

	return Array.from(bytes)
		.map((byte) => byte.toString(16).padStart(2, "0"))
		.join("");
}

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes)
		.map((byte) => byte.toString(16).padStart(2, "0"))
		.join("");
}

function hexToBytes(hex: string): Uint8Array {
	const bytes = new Uint8Array(hex.length / 2);

	for (let i = 0; i < bytes.length; i++) {
		bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	}

	return bytes;
}

async function hashSessionToken(token: string): Promise<string> {
	const encoded = new TextEncoder().encode(token);
	const digest = await crypto.subtle.digest("SHA-256", encoded);

	return bytesToHex(new Uint8Array(digest));
}

async function hashPassword(password: string, salt: string): Promise<string> {
	const encoder = new TextEncoder();

	const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
		"deriveBits",
	]);

	const derivedBits = await crypto.subtle.deriveBits(
		{
			name: "PBKDF2",
			salt: hexToBytes(salt),
			iterations: PBKDF2_ITERATIONS,
			hash: "SHA-256",
		},
		key,
		256,
	);

	return bytesToHex(new Uint8Array(derivedBits));
}

function constantTimeCompare(a: string, b: string): boolean {
	if (a.length !== b.length) {
		return false;
	}

	let difference = 0;

	for (let i = 0; i < a.length; i++) {
		difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
	}

	return difference === 0;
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

// Updated cookie path to allow authentication across all API routes.
function createSessionCookie(token: string): string {
	return `${COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=${SESSION_DURATION}`;
}

function clearSessionCookie(): string {
	return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=0`;
}

async function createSession(userId: string): Promise<string> {
	const token = randomToken();
	const tokenHash = await hashSessionToken(token);
	const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DURATION;

	await env.DB.prepare(
		`INSERT INTO sessions (id, user_id, token_hash, expires_at)
		 VALUES (?, ?, ?, ?)`,
	)
		.bind(crypto.randomUUID(), userId, tokenHash, expiresAt)
		.run();

	return token;
}

async function readRequestBody(request: Request): Promise<AuthRequest | null> {
	try {
		const contentLength = Number(request.headers.get("Content-Length") ?? 0);

		if (contentLength > 10_000) {
			return null;
		}

		const body: unknown = await request.json();

		if (typeof body !== "object" || body === null || Array.isArray(body)) {
			return null;
		}

		return body;
	} catch {
		return null;
	}
}

async function register(request: Request): Promise<Response> {
	const body = await readRequestBody(request);

	if (!body) {
		return jsonResponse({ status: "error", message: "Invalid request body." }, 400);
	}

	const username = body.username?.trim();
	const email = body.email?.trim().toLowerCase();
	const password = body.password;

	if (!username || !email || !password) {
		return jsonResponse(
			{
				status: "error",
				message: "Username, email and password are required.",
			},
			400,
		);
	}

	if (username.length < 3 || username.length > 30) {
		return jsonResponse(
			{
				status: "error",
				message: "Username must contain 3–30 characters.",
			},
			400,
		);
	}

	if (!/^[a-zA-Z0-9_]+$/.test(username)) {
		return jsonResponse(
			{
				status: "error",
				message: "Username can only contain letters, numbers and underscores.",
			},
			400,
		);
	}

	if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return jsonResponse(
			{
				status: "error",
				message: "Please provide a valid email address.",
			},
			400,
		);
	}

	if (password.length < 8 || password.length > 128) {
		return jsonResponse(
			{
				status: "error",
				message: "Password must contain 8–128 characters.",
			},
			400,
		);
	}

	const existingUser = await env.DB.prepare(
		`SELECT id FROM users
		 WHERE username = ? COLLATE NOCASE
		    OR email = ? COLLATE NOCASE
		 LIMIT 1`,
	)
		.bind(username, email)
		.first();

	if (existingUser) {
		return jsonResponse(
			{
				status: "error",
				message: "Username or email is already registered.",
			},
			409,
		);
	}

	const userId = crypto.randomUUID();
	const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
	const passwordHash = await hashPassword(password, salt);

	await env.DB.prepare(
		`INSERT INTO users
		 (id, username, email, password_hash, password_salt)
		 VALUES (?, ?, ?, ?, ?)`,
	)
		.bind(userId, username, email, passwordHash, salt)
		.run();

	const token = await createSession(userId);

	return jsonResponse(
		{
			status: "success",
			message: "Account registered successfully.",
			user: {
				id: userId,
				username,
				email,
			},
		},
		201,
		{ "Set-Cookie": createSessionCookie(token) },
	);
}

async function login(request: Request): Promise<Response> {
	const body = await readRequestBody(request);

	if (!body) {
		return jsonResponse({ status: "error", message: "Invalid request body." }, 400);
	}

	const identifier = body.identifier?.trim();
	const password = body.password;

	if (!identifier || !password) {
		return jsonResponse(
			{
				status: "error",
				message: "Email or username and password are required.",
			},
			400,
		);
	}

	const user = await env.DB.prepare(
		`SELECT id, username, email, password_hash, password_salt,
		        created_at
		 FROM users
		 WHERE username = ? COLLATE NOCASE
		    OR email = ? COLLATE NOCASE
		 LIMIT 1`,
	)
		.bind(identifier, identifier)
		.first<User>();

	if (!user) {
		return jsonResponse(
			{
				status: "error",
				message: "Invalid username/email or password.",
			},
			401,
		);
	}

	const submittedHash = await hashPassword(password, user.password_salt);

	if (!constantTimeCompare(submittedHash, user.password_hash)) {
		return jsonResponse(
			{
				status: "error",
				message: "Invalid username/email or password.",
			},
			401,
		);
	}

	const token = await createSession(user.id);

	return jsonResponse(
		{
			status: "success",
			message: "Login successful.",
			user: {
				id: user.id,
				username: user.username,
				email: user.email,
			},
		},
		200,
		{ "Set-Cookie": createSessionCookie(token) },
	);
}

async function logout(request: Request): Promise<Response> {
	const token = getCookie(request, COOKIE_NAME);

	if (token) {
		const tokenHash = await hashSessionToken(token);

		await env.DB.prepare(
			`UPDATE sessions
			 SET revoked_at = ?
			 WHERE token_hash = ?
			   AND revoked_at IS NULL`,
		)
			.bind(Math.floor(Date.now() / 1000), tokenHash)
			.run();
	}

	return jsonResponse(
		{
			status: "success",
			message: "Logged out successfully.",
		},
		200,
		{ "Set-Cookie": clearSessionCookie() },
	);
}

async function getMe(request: Request): Promise<Response> {
	const auth: SessionUser | Response = await requireUser(request);

	if ("status" in auth && typeof auth.status === "number") {
		return auth;
	}

	return jsonResponse({
		status: "success",
		user: auth,
	});
}

function preflightResponse(origin: string): Response {
	return new Response(null, {
		status: 204,
		headers: {
			"Access-Control-Allow-Origin": origin,
			"Access-Control-Allow-Credentials": "true",
			"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
			"Access-Control-Allow-Headers": "Content-Type",
			"Access-Control-Max-Age": "86400",
			Vary: "Origin",
		},
	});
}

export default {
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		const path = url.pathname;
		const origin = request.headers.get("Origin");

		if (origin && !ALLOWED_ORIGINS.has(origin)) {
			return jsonResponse(
				{
					status: "error",
					message: "Origin not allowed.",
				},
				403,
			);
		}

		if (request.method === "OPTIONS") {
			if (!origin || !ALLOWED_ORIGINS.has(origin)) {
				return jsonResponse(
					{
						status: "error",
						message: "Origin not allowed.",
					},
					403,
				);
			}

			return preflightResponse(origin);
		}

		try {
			let response: Response;

			if (path === "/api/health" && request.method === "GET") {
				const result = await env.DB.prepare("SELECT 1 AS connected").first<{
					connected: number;
				}>();

				response = jsonResponse({
					status: "success",
					message: "Chick & Co API is running.",
					database: result?.connected === 1 ? "connected" : "disconnected",
				});
			} else if (path === "/api/auth/register" && request.method === "POST") {
				response = await register(request);
			} else if (path === "/api/auth/login" && request.method === "POST") {
				response = await login(request);
			} else if (path === "/api/auth/logout" && request.method === "POST") {
				response = await logout(request);
			} else if (path === "/api/auth/me" && request.method === "GET") {
				response = await getMe(request);
			} else {
				response = jsonResponse(
					{
						status: "error",
						message: "Route not found.",
					},
					404,
				);
			}

			return corsResponse(response, origin);
		} catch (error) {
			console.error("API request failed:", error);

			const response = jsonResponse(
				{
					status: "error",
					message: "An unexpected server error occurred.",
				},
				500,
			);

			return corsResponse(response, origin);
		}
	},
} satisfies ExportedHandler;
