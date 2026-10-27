import type { AuthenticatedUser } from "./auth-user.ts";

export type ProviderSession = {
  user: { id: string; email: string; name: string; emailVerified: boolean };
} | null;

// The caller must obtain this from Better Auth's validated session API, never
// from a JSON request body, client headers, or a raw cookie payload.
export function applicationUser(session: ProviderSession): AuthenticatedUser | null {
  if (!session || session.user.emailVerified !== true) return null;
  const { id, email, name } = session.user;
  return { userId: id, email, displayName: name || email, fullName: name || null };
}
