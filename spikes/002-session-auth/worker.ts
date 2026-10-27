import handler from "vinext/server/fetch-handler";
import { preparedRequest } from "./prepared-request";
import { AUTH_ORIGIN, SPIKE_MARKER, spikeAuth } from "./auth";

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    // Local-only spike. Refuse other origins/hosts or an unmarked deployment.
    if (new URL(request.url).origin !== AUTH_ORIGIN || !env.DB ||
      (env as { SPIKE_MODE?: string }).SPIKE_MODE !== SPIKE_MARKER) return new Response(null, { status: 404 });
    const clean = await preparedRequest(request);
    if (!clean) return new Response(null, { status: 413 });
    const path = new URL(clean.url).pathname;
    if (path === "/__spike/runtime") return Response.json({ spike: SPIKE_MARKER }, { headers: { "Cache-Control": "no-store" } });
    if (path.startsWith("/api/auth/")) return spikeAuth(env.DB).handler(clean);
    return handler.fetch(clean, env, ctx);
  },
};
export default worker;
