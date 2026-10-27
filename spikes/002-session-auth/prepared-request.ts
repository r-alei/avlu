import { anonymousRequest } from "../001-independent-runtime/anonymous-request.ts";

// Drain the external stream before a handler can return an early auth failure.
// Keep memory bounded even for chunked bodies; existing route-specific limits
// (8 KB JSON / 256 KB logos) still apply after this local ingress boundary.
export async function preparedRequest(request: Request, maxBytes = 256 * 1024): Promise<Request | null> {
  const clean = anonymousRequest(request);
  if (!clean.body) return clean;
  const reader = clean.body.getReader();
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (size + value.byteLength > maxBytes) {
      await reader.cancel();
      return null;
    }
    bytes.set(value, size);
    size += value.byteLength;
  }
  return new Request(clean, { body: bytes.slice(0, size) });
}
