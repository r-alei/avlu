// Transitional provider configuration, shared by server and client UI.
// Changing these paths alone does not implement a new authentication provider.
const SIGN_IN_PATH = "/signin-with-chatgpt";
const SIGN_OUT_PATH = "/signout-with-chatgpt";
export const signInLabel = "ChatGPT ile giriş yap";

export function signInPath(returnTo: string): string {
  return `${SIGN_IN_PATH}?return_to=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

export function signOutPath(returnTo = "/"): string {
  return `${SIGN_OUT_PATH}?return_to=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

function safeReturnPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  let url: URL;
  try {
    url = new URL(value, "https://app.local");
  } catch {
    return "/";
  }
  if (url.origin !== "https://app.local") return "/";
  if ([SIGN_IN_PATH, SIGN_OUT_PATH, "/callback"].includes(url.pathname)) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}
