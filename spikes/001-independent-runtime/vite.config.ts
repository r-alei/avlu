import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vinext from "vinext";
import { configureToolEnvironment } from "../../scripts/tool-environment.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = "spikes/001-independent-runtime/.runtime/dist";

export default defineConfig(async () => {
  configureToolEnvironment(root);
  const { cloudflare } = await import("@cloudflare/vite-plugin");
  return {
    root,
    cacheDir: "spikes/001-independent-runtime/.runtime/vite-cache",
    build: { outDir: output },
    environments: { client: { build: { outDir: `${output}/client` } } },
    server: { host: "127.0.0.1", port: 5174, strictPort: true },
    plugins: [
      vinext({ rscOutDir: `${output}/server`, ssrOutDir: `${output}/server/ssr`, clientOutDir: `${output}/client` }),
      cloudflare({
        configPath: fileURLToPath(new URL("./wrangler.json", import.meta.url)),
        persistState: { path: "spikes/001-independent-runtime/.runtime/state" },
        remoteBindings: false,
        inspectorPort: false,
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
      }),
    ],
  };
});
