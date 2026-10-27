import { headers } from "next/headers";
import { env } from "cloudflare:workers";
import { spikeAuth, SPIKE_MARKER } from "./auth";
import { applicationUser } from "./application-user";
export type { AuthenticatedUser } from "../../app/lib/auth-user";

export async function getCurrentUser() {
  if (!env.DB || (env as { SPIKE_MODE?: string }).SPIKE_MODE !== SPIKE_MARKER) return null;
  const session = await spikeAuth(env.DB).api.getSession({ headers: await headers() });
  return applicationUser(session);
}
