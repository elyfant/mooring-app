// Generate src/lib/api/schema.d.ts from the API's OpenAPI schema.
//
//   npm run gen:api                 # from ../api/openapi.json (offline)
//   API_URL=http://localhost:8000 npm run gen:api   # from a running API
//
// The generated file is committed so the web project type-checks without the
// API present; CI regenerates and diffs it (architecture.md §4.4).

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const OUT = "src/lib/api/schema.d.ts";
const fileSource = fileURLToPath(
	new URL("../../api/openapi.json", import.meta.url),
);
const source = process.env.API_URL
	? `${process.env.API_URL}/openapi.json`
	: fileSource;

if (!process.env.API_URL && !existsSync(fileSource)) {
	console.error(
		[
			`${fileSource} not found.`,
			"Regenerate it:  (cd ../api && .venv/bin/python scripts/dump_openapi.py)",
			"or point at a running API:  API_URL=http://localhost:8000 npm run gen:api",
		].join("\n"),
	);
	process.exit(1);
}

execFileSync("npx", ["--yes", "openapi-typescript", source, "-o", OUT], {
	stdio: "inherit",
});
console.log(`wrote ${OUT} from ${source}`);
