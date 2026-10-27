import { sessionAuthEnabled } from "../../../lib/auth-links";
import { preparedRequest } from "../../../lib/prepared-request";
import { runtimeEnv } from "../../../lib/runtime";
import { failure } from "../../../lib/server";
import { handleSessionAuthRequest } from "../../../lib/session-auth";

async function dispatch(request: Request): Promise<Response> {
  if (!sessionAuthEnabled) return new Response(null, { status: 404 });
  try {
    const clean = await preparedRequest(request);
    if (!clean) return new Response(null, { status: 413 });
    return await handleSessionAuthRequest(clean, runtimeEnv());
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
