import { AppError, CAFE, validateTransition } from "../../../lib/domain";
import { db, requireAdmin, feedbackColumns, randomToken, readBody, json, failure } from "../../../lib/server";
export async function GET(){try{await requireAdmin();const {results}=await db().prepare(`SELECT ${feedbackColumns} FROM feedback WHERE cafe_id=? ORDER BY created_at DESC LIMIT 500`).bind(CAFE.id).all();return json({items:results});}catch(e){return failure(e);}}
export async function PATCH(request:Request){try{
 const user=await requireAdmin();const body=await readBody(request);
 if(typeof body.id!=="string")throw new AppError("Bildirim seçin.");
 const old=await db().prepare("SELECT status FROM feedback WHERE id=? AND cafe_id=?").bind(body.id,CAFE.id).first<{status:number}>();if(!old)throw new AppError("Bildirim bulunamadı.",404);
 const change=validateTransition(old.status,body.status,body.reply);const now=Date.now();
 const results=await db().batch([
 db().prepare("UPDATE feedback SET status=?,reply=?,updated_at=? WHERE id=? AND cafe_id=? AND status=?").bind(change.status,change.reply,now,body.id,CAFE.id,old.status),
 db().prepare("INSERT INTO feedback_events (id,feedback_id,actor_id,status,reply,created_at) SELECT ?,?,?,?,?,? WHERE changes()=1").bind(randomToken(),body.id,user.userId,change.status,change.reply,now),
 ]);
 if(!results[0].meta.changes)throw new AppError("Bildirim başka bir ekranda güncellendi. Yenileyip tekrar deneyin.",409);
 return json({ok:true});
}catch(e){return failure(e);}}
