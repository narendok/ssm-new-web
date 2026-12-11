// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import path from "node:path";
import { loadEnv, type Plugin } from "vite";

const voiceAssistantDevEnv: Plugin = {
  name: "voice-assistant-dev-env",
  apply: "serve",
  config(_config, { mode }) {
    // Vite loads .env files into its own environment. Pass only the voice
    // settings to the local server process, without defining client variables.
    const env = loadEnv(mode, process.cwd(), "OPENAI_");
    for (const name of ["OPENAI_API_KEY", "OPENAI_MODEL"]) {
      const value = env[name];
      if (value && !process.env[name]) process.env[name] = value;
    }
  },
};

// Keep Vite's disposable optimizer cache inside the workspace. The Windows
// LocalAppData location can reject atomic rename/removal during dependency
// optimization, leaving stale optimized-dependency URLs on the next startup.
// Keep the optimizer cache in one stable, workspace-local location so the
// browser and Vite do not mix optimized modules from old and new cache roots.
const viteCacheDir = process.env["SSM_VITE_CACHE_DIR"] || path.join(process.cwd(), ".vite-cache");

export default defineConfig({
  vite: {
    plugins: [voiceAssistantDevEnv],
    // This generated directory is ignored by Git and remains available to local
    // development without relying on profile-level cache permissions.
    cacheDir: viteCacheDir,
    // The single portal route carries the complete workspace shell. Transform it
    // during dev startup so the first browser navigation does not wait for a cold
    // client/SSR dependency waterfall.
    server: {
      // Production builds write generated HTML/assets here. Watching that output
      // makes the dev preview reload mid-build even though application source is
      // unchanged; keep generated deployment files out of the HMR watch set.
      watch: {
        ignored: ["**/.output/**", "**/.wrangler/**"],
      },
      warmup: {
        clientFiles: ["./src/routes/index.tsx"],
        ssrFiles: ["./src/routes/index.tsx"],
      },
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
