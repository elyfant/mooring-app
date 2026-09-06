import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "./schema";

const TOKEN_KEY = "mooring.token";

export function getToken(): string | null {
	if (typeof window === "undefined") return null;
	try {
		return window.localStorage.getItem(TOKEN_KEY);
	} catch {
		return null;
	}
}

export function setToken(token: string | null): void {
	try {
		if (token) window.localStorage.setItem(TOKEN_KEY, token);
		else window.localStorage.removeItem(TOKEN_KEY);
	} catch {}
}

const authMiddleware: Middleware = {
	onRequest({ request }) {
		const token = getToken();
		if (token) request.headers.set("Authorization", `Bearer ${token}`);
		return request;
	},
};

// baseUrl "" -> same-origin. `next dev` rewrites /v1 and /healthz to the API
// (next.config.mjs); in production Caddy does the same routing.
export const api = createClient<paths>({
	baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
});
api.use(authMiddleware);

export type { paths, components } from "./schema";
