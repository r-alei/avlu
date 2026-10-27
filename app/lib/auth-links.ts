// Both client navigation and server identity selection read the same build/env
// mode so UI routes and server session checks cannot drift out of sync.
// Native email/password session auth is the default; legacy Sites mode requires AVLU_AUTH_MODE="sites".
export const sessionAuthEnabled =
  import.meta.env?.AVLU_AUTH_MODE !== "sites" &&
  (typeof process === "undefined" || process.env?.AVLU_AUTH_MODE !== "sites");
const SIGN_IN_PATH = sessionAuthEnabled ? "/giris" : "/signin-with-chatgpt";
const SIGN_OUT_PATH = sessionAuthEnabled ? "/cikis" : "/signout-with-chatgpt";
export const signInLabel = sessionAuthEnabled ? "E-posta ile giriş yap" : "ChatGPT ile giriş yap";

export function signInPath(returnTo: string): string {
  return `${SIGN_IN_PATH}?return_to=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

export function signOutPath(returnTo = "/"): string {
  return `${SIGN_OUT_PATH}?return_to=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

export function safeReturnPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  let url: URL;
  try {
    url = new URL(value, "https://app.local");
  } catch {
    return "/";
  }
  if (url.origin !== "https://app.local" || !url.pathname.startsWith("/") || url.pathname.startsWith("//")) return "/";
  if (["/signin-with-chatgpt", "/signout-with-chatgpt", "/callback", "/giris", "/kayit", "/eposta-dogrulama", "/parola-sifirla", "/cikis"].includes(url.pathname)) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}
