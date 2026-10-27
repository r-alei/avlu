function cleanHeaders(requestHeaders: Headers): Headers {
  const headers = new Headers(requestHeaders);
  for (const name of [...headers.keys()]) {
    if (name.startsWith("oai-authenticated-user-")) headers.delete(name);
  }
  return headers;
}

function normalizeLoopbackUrl(request: Request): string {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return request.url;
  try {
    const url = new URL(request.url);
    if (["127.0.0.1", "localhost"].includes(url.hostname)) {
      url.host = host;
      return url.toString();
    }
  } catch {
    // Keep original request.url if parsing fails.
  }
  return request.url;
}

export function stripSitesIdentityHeaders(request: Request): Request {
  const headers = cleanHeaders(request.headers);
  const url = normalizeLoopbackUrl(request);
  if (!request.body) return new Request(url, { method: request.method, headers });
  return new Request(url, { method: request.method, headers, body: request.body, duplex: "half" } as RequestInit);
}

// Drain the external stream before a handler can return an early auth failure.
// Keep memory bounded even for chunked bodies; existing route-specific limits
// (8 KB JSON / 256 KB logos) still apply after this ingress boundary.
export async function preparedRequest(request: Request, maxBytes = 256 * 1024): Promise<Request | null> {
  const headers = cleanHeaders(request.headers);
  const url = normalizeLoopbackUrl(request);
  if (!request.body) return new Request(url, { method: request.method, headers });
  const reader = request.body.getReader();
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
  return new Request(url, { method: request.method, headers, body: bytes.slice(0, size) });
}
