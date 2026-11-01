import { runtimeEnv } from "./runtime";
import { getCurrentUser, type AuthenticatedUser } from "./auth";
import { AppError, allowsRole, PLAN_LIMITS, UPGRADE_HINT, type CafeContext, type BranchAccess, type Plan } from "./domain";
import { db } from "./server";
import { backfillLegacy } from "./legacy-backfill";

const columns="b.id,b.organization_id AS organizationId,o.name,b.name AS branch,o.slug AS organizationSlug,b.slug AS branchSlug,b.table_count AS tableCount,t.primary_color AS primaryColor,t.background_color AS backgroundColor,t.logo_key AS logoKey,t.updated_at AS brandUpdatedAt,(SELECT code FROM qr_links WHERE cafe_id=b.id ORDER BY table_number LIMIT 1) AS primaryQrCode";
// Effective plan as SQL: premium only while its optional end date is still ahead. Rust uses the same expression.
export const planExpression=(organization:string)=>`CASE WHEN EXISTS (SELECT 1 FROM organization_plans p WHERE p.organization_id=${organization} AND p.plan='premium' AND (p.plan_until IS NULL OR p.plan_until>CAST(strftime('%s','now') AS INTEGER)*1000)) THEN 'premium' ELSE 'free' END`;
const joined="branches b JOIN organizations o ON o.id=b.organization_id JOIN branding t ON t.organization_id=o.id";
type ContextRow=Omit<CafeContext,"customerPath"|"logoUrl"> & {logoKey:string|null;brandUpdatedAt:number;primaryQrCode?:string|null;role?:BranchAccess["role"];plan?:Plan};
function context(row:ContextRow):CafeContext{return {id:row.id,organizationId:row.organizationId,name:row.name,branch:row.branch,organizationSlug:row.organizationSlug,branchSlug:row.branchSlug,tableCount:row.tableCount,primaryColor:row.primaryColor,backgroundColor:row.backgroundColor,logoUrl:row.logoKey?`/api/logo/${encodeURIComponent(row.organizationId)}?v=${row.brandUpdatedAt}`:null,customerPath:row.primaryQrCode?`/q/${row.primaryQrCode}`:"/"};}
export async function branchContext(id:string){await backfillLegacy(db());const row=await db().prepare(`SELECT ${columns} FROM ${joined} WHERE b.id=?`).bind(id).first<ContextRow>();if(!row)throw new AppError("Şube bulunamadı.",404);return context(row);}

export async function publicContext(input:{qrCode?:string|null;branchId?:string|null}){
 await backfillLegacy(db());
 if(typeof input.qrCode!=="string"||!/^[a-f0-9]{32}$/.test(input.qrCode))throw new AppError("QR bağlantısı geçersiz.",404);
 const qr=await db().prepare("SELECT cafe_id,table_number FROM qr_links WHERE code=?").bind(input.qrCode).first<{cafe_id:string;table_number:number}>();
 if(!qr)throw new AppError("QR bağlantısı geçersiz.",404);
 if(input.branchId&&input.branchId!==qr.cafe_id)throw new AppError("QR ve şube eşleşmiyor.");
 return {cafe:await branchContext(qr.cafe_id),tableNumber:qr.table_number};
}
export async function signedUser(){
 const user=await getCurrentUser();if(!user)throw new AppError("Hesabınızla giriş yapın.",401);
 await backfillLegacy(db());
 // The configured original owner can bootstrap the platform exactly once.
 // An explicit legacy Avlu membership preserves that owner's original pilot access.
 const env=runtimeEnv();
 if(env.ADMIN_EMAIL&&user.email.toLowerCase()===env.ADMIN_EMAIL.toLowerCase()){
  const now=Date.now();await db().batch([
   db().prepare("INSERT INTO platform_admins (user_id,created_at) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM platform_admins)").bind(user.userId,now),
   db().prepare("INSERT OR IGNORE INTO memberships (user_id,organization_id,scope,role,email,created_at) SELECT ?,'org-avlu','*','owner',?,? WHERE changes()=1").bind(user.userId,user.email.toLowerCase(),now),
  ]);
 }
 return user;
}
export async function isPlatformAdmin(userId:string){return !!await db().prepare("SELECT user_id FROM platform_admins WHERE user_id=?").bind(userId).first();}
// The platform panel must not reveal its existence: anonymous and non-admin callers get the same 404.
export async function requirePlatformAdmin(){if(!await getCurrentUser())throw new AppError("Bulunamadı.",404);const user=await signedUser();if(!await isPlatformAdmin(user.userId))throw new AppError("Bulunamadı.",404);return user;}
export async function accessibleBranches(user:AuthenticatedUser):Promise<BranchAccess[]>{
 const {results}=await db().prepare(`SELECT ${columns},${planExpression("o.id")} AS plan,MAX(CASE m.role WHEN 'owner' THEN 3 WHEN 'manager' THEN 2 WHEN 'staff' THEN 1 ELSE 0 END) AS level FROM ${joined} JOIN memberships m ON m.organization_id=b.organization_id AND (m.scope='*' OR m.scope=b.id) WHERE m.user_id=? GROUP BY b.id ORDER BY o.name,b.name`).bind(user.userId).all<ContextRow & {level:number}>();
 return results.filter(r=>r.level>0).map(r=>({...context(r),role:(["staff","staff","manager","owner"] as const)[r.level],plan:r.plan==="premium"?"premium":"free"}));
}
export async function requireAccess(branchId?:string|null,manage=false){const user=await signedUser();const list=await accessibleBranches(user);const cafe=branchId?list.find(b=>b.id===branchId):list[0];if(!cafe||!allowsRole(cafe.role,manage))throw new AppError("Bu şube için yetkiniz yok.",403);return {user,cafe};}
export async function canManageOrganization(user:AuthenticatedUser,organizationId:string){return await isPlatformAdmin(user.userId)||!!await db().prepare("SELECT user_id FROM memberships WHERE user_id=? AND organization_id=? AND scope='*' AND role='owner'").bind(user.userId,organizationId).first();}
export async function requireOrganizationManager(organizationId:string){const user=await signedUser();if(!await canManageOrganization(user,organizationId))throw new AppError("Bu işletmeyi yönetme yetkiniz yok.",403);return user;}
export async function organizationPlan(organizationId:string):Promise<Plan>{const row=await db().prepare(`SELECT ${planExpression("?")} AS plan`).bind(organizationId).first<{plan:string}>();return row?.plan==="premium"?"premium":"free";}
// Free-plan limits are enforced here, on the server; the panel only mirrors them.
export async function assertPlanAllows(organizationId:string,check:{branches?:boolean;tables?:number;members?:boolean;branding?:boolean}){
 if(await organizationPlan(organizationId)==="premium")return;
 const free=PLAN_LIMITS.free;
 if(check.tables!==undefined&&check.tables>free.tables)throw new AppError(`Ücretsiz planda en fazla ${free.tables} masa olabilir. ${UPGRADE_HINT}`,403);
 if(check.branches){const row=await db().prepare("SELECT COUNT(*) AS n FROM branches WHERE organization_id=?").bind(organizationId).first<{n:number}>();if((row?.n??0)>=free.branches)throw new AppError(`Ücretsiz planda ${free.branches} şube açılabilir. ${UPGRADE_HINT}`,403);}
 if(check.members){const row=await db().prepare("SELECT (SELECT COUNT(DISTINCT user_id) FROM memberships WHERE organization_id=?)+(SELECT COUNT(*) FROM invitations WHERE organization_id=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>?) AS n").bind(organizationId,organizationId,Date.now()).first<{n:number}>();if((row?.n??0)>=free.members)throw new AppError(`Ücretsiz planda en fazla ${free.members} ekip üyesi olabilir. ${UPGRADE_HINT}`,403);}
 if(check.branding)throw new AppError("Logo ve renkler Premium planda değiştirilebilir.",403);
}
