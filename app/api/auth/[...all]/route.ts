import { env } from "cloudflare:workers";
import { sessionAuthEnabled } from "../../../lib/auth-links";
import { failure } from "../../../lib/server";
import { handleSessionAuthRequest } from "../../../lib/session-auth";

async function dispatch(request: Request): Promise<Response> {
  if (!sessionAuthEnabled) return new Response(null, { status: 404 });
  try {
    return await handleSessionAuthRequest(request, env);
  } catch (error) {
    return failure(error);
  }
}

export async function GET(request: Request): Promise<Response> {
  return dispatch(request);
}

export async function POST(request: Request): Promise<Response> {
  return dispatch(request);
}
