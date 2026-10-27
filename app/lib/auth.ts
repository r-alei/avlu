import { runtimeEnv } from "./runtime";
import { headers } from "next/headers";
import { getSessionUser } from "./session-auth";
export type { AuthenticatedUser } from "./auth-user";

export async function getCurrentUser() {
  return getSessionUser(await headers(), runtimeEnv());
}
