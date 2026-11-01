import { AppError,textValue } from "../../../lib/domain";
import { db,readBody,json,failure } from "../../../lib/server";
import { requirePlatformAdmin } from "../../../lib/tenancy";
// Plans are granted by hand from the platform panel; there is no payment provider.
export async function PATCH(request:Request){try{
 await requirePlatformAdmin();const body=await readBody(request);
 const organizationId=textValue(body.organizationId,"İşletme",80),plan=body.plan;
 if(plan!=="free"&&plan!=="premium")throw new AppError("Geçerli bir plan seçin.");
 const until=body.planUntil===null||body.planUntil===undefined?null:body.planUntil;
 if(until!==null&&(typeof until!=="number"||!Number.isInteger(until)||until<=0))throw new AppError("Geçerli bir bitiş tarihi seçin.");
 if(!await db().prepare("SELECT id FROM organizations WHERE id=?").bind(organizationId).first())throw new AppError("İşletme bulunamadı.",404);
 await db().prepare("INSERT INTO organization_plans (organization_id,plan,plan_until,updated_at) VALUES (?,?,?,?) ON CONFLICT(organization_id) DO UPDATE SET plan=excluded.plan,plan_until=excluded.plan_until,updated_at=excluded.updated_at").bind(organizationId,plan,plan==="premium"?until:null,Date.now()).run();
 return json({ok:true});
}catch(e){return failure(e);}}
