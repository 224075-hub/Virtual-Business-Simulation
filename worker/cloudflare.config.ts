import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "chick-co-auth-api",
		compatibilityDate: "2026-12-17",
		entrypoint,
		observability: {
			enabled: true,
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
		env: {
			WORLD: bindings.text("World"),
			DB: bindings.d1({
				id: "383e3a2e-af59-496b-965a-e4d37022c6d0",
				name: "chick-co-db",
			}),
		},
	},
});
