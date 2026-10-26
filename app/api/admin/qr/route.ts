import { db,readBody,json,failure } from "../../../lib/server";
import { requireAccess } from "../../../lib/tenancy";
import { qrStatements } from "../../../lib/qr";
export async function GET(request:Request){try{const {cafe}=await requireAccess(new URL(request.url).searchParams.get("branchId"),true);const {results}=await db().prepare("SELECT code,table_number AS tableNumber FROM qr_links WHERE cafe_id=? ORDER BY table_number").bind(cafe.id).all();return json({items:results});}catch(e){return failure(e);}}
export async function POST(request:Request){try{const {cafe}=await requireAccess(new URL(request.url).searchParams.get("branchId"),true);await readBody(request);await db().batch(qrStatements(cafe.id,cafe.tableCount));return json({ok:true});}catch(e){return failure(e);}}
