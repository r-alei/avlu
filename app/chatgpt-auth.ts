import { headers } from "next/headers";
import { redirect } from "next/navigation";

import type { AuthenticatedUser } from "./lib/auth-user";
import { sitesUser } from "./lib/sites-user";
import { signInPath } from "./lib/auth-links";

// Legacy exports remain available while consumers use the neutral auth facade.
export type ChatGPTUser = AuthenticatedUser;
export { signInPath as chatGPTSignInPath, signOutPath as chatGPTSignOutPath } from "./lib/auth-links";

export async function getChatGPTUser(): Promise<ChatGPTUser | null> {
  return sitesUser(await headers());
}

export async function requireChatGPTUser(
  returnTo: string,
): Promise<ChatGPTUser> {
  const user = await getChatGPTUser();
  if (user) return user;

  redirect(signInPath(returnTo));
}
