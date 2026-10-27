const SIGN_IN_PATH = "/giris";
const SIGN_OUT_PATH = "/cikis";
export const signInLabel = "E-posta ile giriş yap";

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
