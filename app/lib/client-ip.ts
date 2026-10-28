// Client IP set by the hosting proxy: Vercel (x-real-ip / x-forwarded-for), Cloudflare (cf-connecting-ip).
// Without it every customer would share one rate-limit bucket and block each other.
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return headers.get("x-real-ip")?.trim() || headers.get("cf-connecting-ip")?.trim() || forwarded || "unavailable";
}
