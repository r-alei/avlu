import { AppError, CAFE, validateSubmission } from "../../lib/domain";
import {db,sha256,randomToken,feedbackColumns,rateLimit,readBody,json,failure} from "../../lib/server";
export async function POST(request:Request){try{
 const input=validateSubmission(await readBody(request));const tokenHash=await sha256(input.token);
 const previous=await db().prepare("SELECT id FROM feedback WHERE token_hash=? AND cafe_id=?").bind(tokenHash,CAFE.id).first();
 if(previous)return json({ok:true},200);
 await rateLimit(request);
 let tableNumber:number|null=null;
 if(input.qrCode){const qr=await db().prepare("SELECT table_number FROM qr_links WHERE code=? AND cafe_id=?").bind(input.qrCode,CAFE.id).first<{table_number:number}>();if(!qr)throw new AppError("QR bağlantısı artık geçerli değil.",404);if(input.shareTable)tableNumber=qr.table_number;}
 const now=Date.now();
 await db().prepare("INSERT OR IGNORE INTO feedback (id,cafe_id,token_hash,category,message,table_number,status,reply,created_at,updated_at) VALUES (?,?,?,?,?,?,0,'',?,?)").bind(randomToken(),CAFE.id,tokenHash,input.category,input.message,tableNumber,now,now).run();
 return json({ok:true},201);
}catch(e){return failure(e);}}
export async function GET(request:Request){try{
 const token=request.headers.get("x-feedback-token");if(!token||!/^[a-f0-9]{64}$/.test(token))throw new AppError("Takip bağlantısı geçersiz.",404);
 const item=await db().prepare(`SELECT ${feedbackColumns} FROM feedback WHERE token_hash=? AND cafe_id=?`).bind(await sha256(token),CAFE.id).first();
 if(!item)throw new AppError("Bu bağlantıya ait bildirim bulunamadı.",404);return json({item});
}catch(e){return failure(e);}}
