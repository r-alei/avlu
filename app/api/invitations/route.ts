import { readBody,json,failure } from "../../lib/server";
import { signedUser } from "../../lib/tenancy";
import { makeInvitation,acceptInvitation } from "../../lib/invites";
export async function POST(request:Request){try{const user=await signedUser(),body=await readBody(request);return json(await makeInvitation(user,body),201);}catch(e){return failure(e);}}
export async function PATCH(request:Request){try{const user=await signedUser(),body=await readBody(request);return json(await acceptInvitation(user,body.token));}catch(e){return failure(e);}}
