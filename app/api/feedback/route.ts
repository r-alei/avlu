import { AppError,persistSubmission,type StoredSubmission,validateSubmission } from "../../lib/domain";
import {db,sha256,randomToken,feedbackColumns,rateLimit,readBody,json,failure} from "../../lib/server";
import { branchContext,publicContext,organizationPlan } from "../../lib/tenancy";
import { after } from "next/server";
import { runtimeEnv } from "../../lib/runtime";
import { feedbackNotifier } from "../../lib/notify";
export async function POST(request:Request){try{
 const body=await readBody(request),input=validateSubmission(body);
 if(body.branchId!==undefined&&(typeof body.branchId!=="string"||!body.branchId))throw new AppError("Şube bilgisi geçersiz.");
 const {cafe,tableNumber}=await publicContext({qrCode:input.qrCode,branchId:typeof body.branchId==="string"?body.branchId:null});
 const tokenHash=await sha256(input.token);
 const expected:StoredSubmission={cafe_id:cafe.id,message:input.message,category:input.category,table_number:input.shareTable?tableNumber:null};
 const status=await persistSubmission(expected,{
  findExisting:()=>db().prepare("SELECT id,cafe_id,message,category,table_number FROM feedback WHERE token_hash=?").bind(tokenHash).first<StoredSubmission>(),
  checkRateLimit:()=>rateLimit(request),
  insertNew:async()=>{
   const now=Date.now();
   const result=await db().prepare("INSERT OR IGNORE INTO feedback (id,cafe_id,token_hash,category,message,table_number,status,reply,created_at,updated_at) VALUES (?,?,?,?,?,?,0,'',?,?)").bind(randomToken(),cafe.id,tokenHash,input.category,input.message,expected.table_number,now,now).run();
   const created=Boolean(result.meta.changes);
   if(created){
    // Alert the branch team after the customer already has the response.
    const notify=feedbackNotifier(runtimeEnv());
    if(notify&&await organizationPlan(cafe.organizationId)==="premium")after(()=>notify(db(),{organizationId:cafe.organizationId,organization:cafe.name,branchId:cafe.id,branch:cafe.branch,category:input.category,message:input.message,tableNumber:expected.table_number}).catch(error=>console.error("[notify] failed",error)));
   }
   return created;
  },
 });
 return json({ok:true},status);
}catch(e){return failure(e);}}
export async function GET(request:Request){try{
 const token=request.headers.get("x-feedback-token");if(!token||!/^[a-f0-9]{64}$/.test(token))throw new AppError("Takip bağlantısı geçersiz.",404);
 const row=await db().prepare(`SELECT ${feedbackColumns},cafe_id FROM feedback WHERE token_hash=?`).bind(await sha256(token)).first<{cafe_id:string}&Record<string,unknown>>();
 if(!row)throw new AppError("Bildirim bulunamadı.",404);const {cafe_id,...item}=row;return json({item,cafe:await branchContext(cafe_id)});
}catch(e){return failure(e);}}
