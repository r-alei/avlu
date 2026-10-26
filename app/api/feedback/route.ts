import { AppError,validateSubmission } from "../../lib/domain";
import {db,sha256,randomToken,feedbackColumns,rateLimit,readBody,json,failure} from "../../lib/server";
import { branchContext,publicContext } from "../../lib/tenancy";
export async function POST(request:Request){try{
 const body=await readBody(request),input=validateSubmission(body);
 if(body.branchId!==undefined&&(typeof body.branchId!=="string"||!body.branchId))throw new AppError("Şube bilgisi geçersiz.");
 const {cafe,tableNumber}=await publicContext({qrCode:input.qrCode,branchId:typeof body.branchId==="string"?body.branchId:null});
 const tokenHash=await sha256(input.token);
 const previous=await db().prepare("SELECT id,cafe_id,message,category,table_number FROM feedback WHERE token_hash=?").bind(tokenHash).first<{id:string;cafe_id:string;message:string;category:string;table_number:number|null}>();
 if(previous){if(previous.cafe_id!==cafe.id||previous.message!==input.message||previous.category!==input.category||previous.table_number!==(input.shareTable?tableNumber:null))throw new AppError("Bu gönderim anahtarı daha önce kullanıldı. Takip bağlantınızı açın veya yeni bildirim başlatın.",409);return json({ok:true});}
 await rateLimit(request);const now=Date.now();
 await db().prepare("INSERT OR IGNORE INTO feedback (id,cafe_id,token_hash,category,message,table_number,status,reply,created_at,updated_at) VALUES (?,?,?,?,?,?,0,'',?,?)").bind(randomToken(),cafe.id,tokenHash,input.category,input.message,input.shareTable?tableNumber:null,now,now).run();
 return json({ok:true},201);
}catch(e){return failure(e);}}
export async function GET(request:Request){try{
 const token=request.headers.get("x-feedback-token");if(!token||!/^[a-f0-9]{64}$/.test(token))throw new AppError("Takip bağlantısı geçersiz.",404);
 const row=await db().prepare(`SELECT ${feedbackColumns},cafe_id FROM feedback WHERE token_hash=?`).bind(await sha256(token)).first<{cafe_id:string}&Record<string,unknown>>();
 if(!row)throw new AppError("Bildirim bulunamadı.",404);const {cafe_id,...item}=row;return json({item,cafe:await branchContext(cafe_id)});
}catch(e){return failure(e);}}
