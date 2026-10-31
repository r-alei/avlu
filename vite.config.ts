import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
export default defineConfig({
  root: "frontend", plugins: [react()], publicDir: path.resolve("public"),
  build: { outDir: path.resolve("dist"), emptyOutDir: true },
  server: { host: "127.0.0.1", port: 5173, proxy: { "/api": "http://127.0.0.1:5174" } },
});
