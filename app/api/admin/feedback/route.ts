import { AppError,PLAN_LIMITS,validateTransition } from "../../../lib/domain";
import { db,feedbackColumns,randomToken,readBody,json,failure } from "../../../lib/server";
import { requireAccess } from "../../../lib/tenancy";
export async function GET(request:Request){try{const {cafe}=await requireAccess(new URL(request.url).searchParams.get("branchId"));// Free plans see the last 30 days; older messages stay stored and reappear after an upgrade.
 const since=cafe.plan==="premium"?0:Date.now()-PLAN_LIMITS.free.historyDays*86400000;const {results}=await db().prepare(`SELECT ${feedbackColumns} FROM feedback WHERE cafe_id=? AND created_at>=? ORDER BY created_at DESC LIMIT 500`).bind(cafe.id,since).all();return json({items:results});}catch(e){return failure(e);}}
export async function PATCH(request:Request){try{
 // Authorization precedes object lookup; a platform role alone grants no message access.
 const {user,cafe}=await requireAccess(new URL(request.url).searchParams.get("branchId"));const body=await readBody(request);
 if(typeof body.id!=="string")throw new AppError("Bildirim seçin.");
 const old=await db().prepare("SELECT status FROM feedback WHERE id=? AND cafe_id=?").bind(body.id,cafe.id).first<{status:number}>();if(!old)throw new AppError("Bildirim bulunamadı.",404);
 const change=validateTransition(old.status,body.status,body.reply),now=Date.now();
 const results=await db().batch([
 db().prepare("UPDATE feedback SET status=?,reply=?,updated_at=? WHERE id=? AND cafe_id=? AND status=?").bind(change.status,change.reply,now,body.id,cafe.id,old.status),
 db().prepare("INSERT INTO feedback_events (id,feedback_id,actor_id,status,reply,created_at) SELECT ?,?,?,?,?,? WHERE changes()=1").bind(randomToken(),body.id,user.userId,change.status,change.reply,now),
 ]);if(!results[0].meta.changes)throw new AppError("Bildirim başka bir ekranda güncellendi.",409);return json({ok:true});
}catch(e){return failure(e);}}
