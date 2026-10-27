// The session build flag changes navigation only; it must be paired with the
// matching server provider. The existing Sites build keeps its current paths.
export const sessionAuthEnabled = import.meta.env?.AVLU_AUTH_MODE === "session";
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
  if (["/signin-with-chatgpt", "/signout-with-chatgpt", "/callback", "/giris", "/kayit", "/eposta-dogrulama", "/cikis"].includes(url.pathname)) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}
