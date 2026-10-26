import { failure,json } from "../../lib/server";
import { publicContext } from "../../lib/tenancy";
export async function GET(request:Request){try{const p=new URL(request.url).searchParams;return json(await publicContext({qrCode:p.get("qr"),branchId:p.get("branchId"),organization:p.get("organization"),branchSlug:p.get("branch")}));}catch(e){return failure(e);}}
