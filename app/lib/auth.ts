import { runtimeEnv } from "./runtime";
import { headers } from "next/headers";
import { getChatGPTUser } from "../chatgpt-auth";
import { sessionAuthEnabled } from "./auth-links";
import { getSessionUser } from "./session-auth";
export type { AuthenticatedUser } from "./auth-user";

export async function getCurrentUser() {
  if (sessionAuthEnabled) return getSessionUser(await headers(), runtimeEnv());
  return getChatGPTUser();
}
