// This experiment has NO authenticated users. Never accept Sites identity
// headers on an independent ingress, even if a client supplies a legacy cookie.
export function anonymousRequest(request: Request): Request {
  const headers = new Headers(request.headers);
  for (const name of [...headers.keys()]) {
    if (name.startsWith("oai-authenticated-user-")) headers.delete(name);
  }
  return new Request(request, { headers });
}
