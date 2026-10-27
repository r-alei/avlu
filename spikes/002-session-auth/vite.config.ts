import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vinext from "vinext";
import { configureToolEnvironment } from "../../scripts/tool-environment.mjs";
import { authReplacement } from "./auth-replacement.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const provider = fileURLToPath(new URL("./provider-auth.ts", import.meta.url));
const output = "spikes/002-session-auth/.runtime/dist";

export default defineConfig(async () => {
  configureToolEnvironment(root);
  const { cloudflare } = await import("@cloudflare/vite-plugin");
  return {
    root,
    define: { "import.meta.env.AVLU_AUTH_MODE": JSON.stringify("session") },
    cacheDir: "spikes/002-session-auth/.runtime/vite-cache",
    build: { outDir: output },
    environments: { client: { build: { outDir: `${output}/client` } } },
    plugins: [
      { name: "avlu-session-auth-spike", enforce: "pre", resolveId(source: string, importer: string | undefined) { return authReplacement(source, importer, root, provider); } },
      vinext({ rscOutDir: `${output}/server`, ssrOutDir: `${output}/server/ssr`, clientOutDir: `${output}/client` }),
      cloudflare({
        configPath: fileURLToPath(new URL("./wrangler.json", import.meta.url)),
        persistState: { path: "spikes/002-session-auth/.runtime/state" },
        remoteBindings: false,
        inspectorPort: false,
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
      }),
    ],
  };
});
