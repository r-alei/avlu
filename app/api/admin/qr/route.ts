import { CAFE } from "../../../lib/domain";
import { db, requireAdmin, randomToken, readBody, json, failure } from "../../../lib/server";
export async function GET(){try{await requireAdmin();const {results}=await db().prepare("SELECT code,table_number AS tableNumber FROM qr_links WHERE cafe_id=? ORDER BY table_number").bind(CAFE.id).all();return json({items:results});}catch(e){return failure(e);}}
export async function POST(request:Request){try{
 await requireAdmin();await readBody(request);
 const old=await db().prepare("SELECT table_number FROM qr_links WHERE cafe_id=?").bind(CAFE.id).all<{table_number:number}>();const existing=new Set(old.results.map(r=>r.table_number));
 const pending=Array.from({length:12},(_,i)=>i+1).filter(n=>!existing.has(n));
 if(pending.length)await db().batch(pending.map(n=>db().prepare("INSERT OR IGNORE INTO qr_links (code,cafe_id,table_number,created_at) VALUES (?,?,?,?)").bind(randomToken(),CAFE.id,n,Date.now())));
 return json({ok:true});
}catch(e){return failure(e);}}
