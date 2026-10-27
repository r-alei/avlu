import type { AuthenticatedUser } from "./auth-user.ts";

// Only consume headers supplied by the trusted Sites ingress (or its local
// development mock). Parsing headers does not authenticate a standalone host.
export function sitesUser(requestHeaders: Pick<Headers, "get">): AuthenticatedUser | null {
  const userId = requestHeaders.get("oai-authenticated-user-id");
  const email = requestHeaders.get("oai-authenticated-user-email");
  if (!userId || !email) return null;

  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  let fullName: string | null = null;
  if (encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") === "percent-encoded-utf-8") {
    try {
      fullName = decodeURIComponent(encodedFullName);
    } catch {
      // Invalid optional display data must not prevent an authenticated login.
    }
  }

  return { userId, email, displayName: fullName ?? email, fullName };
}
