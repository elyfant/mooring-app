/** @type {import('next').NextConfig} */

// During `next dev` the browser calls the API same-origin (`/v1/...`,
// `/healthz`) and Next proxies to the FastAPI service — no CORS, and it matches
// production where Caddy routes `/v1` to the api container.
const apiProxyUrl = process.env.API_PROXY_URL ?? "http://localhost:8000";

const nextConfig = {
	output: "standalone", // for the phase-10 Docker image
	async rewrites() {
		return [
			{ source: "/v1/:path*", destination: `${apiProxyUrl}/v1/:path*` },
			{
				source: "/healthz/:path*",
				destination: `${apiProxyUrl}/healthz/:path*`,
			},
		];
	},
};

export default nextConfig;
