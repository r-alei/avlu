import handler from "vinext/server/fetch-handler";
import { anonymousRequest } from "./anonymous-request";

// Anonymous customer-flow experiment only. No Sites or connector bindings.
const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    return handler.fetch(anonymousRequest(request), env, ctx);
  },
};

export default worker;
