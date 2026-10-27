import { env } from "cloudflare:workers";
import { getCurrentUser, type AuthenticatedUser } from "./auth";
import { AppError, allowsRole, type CafeContext, type BranchAccess } from "./domain";
import { db } from "./server";
import { backfillLegacy } from "./legacy-backfill";

const columns="b.id,b.organization_id AS organizationId,o.name,b.name AS branch,o.slug AS organizationSlug,b.slug AS branchSlug,b.table_count AS tableCount,t.primary_color AS primaryColor,t.background_color AS backgroundColor,t.logo_key AS logoKey,t.updated_at AS brandUpdatedAt";
const joined="branches b JOIN organizations o ON o.id=b.organization_id JOIN branding t ON t.organization_id=o.id";
type ContextRow=Omit<CafeContext,"customerPath"|"logoUrl"> & {logoKey:string|null;brandUpdatedAt:number;role?:BranchAccess["role"]};
function context(row:ContextRow):CafeContext{return {id:row.id,organizationId:row.organizationId,name:row.name,branch:row.branch,organizationSlug:row.organizationSlug,branchSlug:row.branchSlug,tableCount:row.tableCount,primaryColor:row.primaryColor,backgroundColor:row.backgroundColor,logoUrl:row.logoKey?`/api/logo/${encodeURIComponent(row.organizationId)}?v=${row.brandUpdatedAt}`:null,customerPath:`/k/${row.organizationSlug}/${row.branchSlug}`};}
export async function branchContext(id:string){await backfillLegacy(db());const row=await db().prepare(`SELECT ${columns} FROM ${joined} WHERE b.id=?`).bind(id).first<ContextRow>();if(!row)throw new AppError("Şube bulunamadı.",404);return context(row);}
export async function slugContext(organization:string,branch:string){await backfillLegacy(db());const row=await db().prepare(`SELECT ${columns} FROM ${joined} WHERE o.slug=? AND b.slug=?`).bind(organization,branch).first<ContextRow>();if(!row)throw new AppError("Kafe bulunamadı.",404);return context(row);}
export async function publicContext(input:{qrCode?:string|null;branchId?:string|null;organization?:string|null;branchSlug?:string|null}){
 await backfillLegacy(db());
 if(input.qrCode){const qr=await db().prepare("SELECT cafe_id,table_number FROM qr_links WHERE code=?").bind(input.qrCode).first<{cafe_id:string;table_number:number}>();if(!qr)throw new AppError("QR bağlantısı geçersiz.",404);if(input.branchId&&input.branchId!==qr.cafe_id)throw new AppError("QR ve şube eşleşmiyor.");return {cafe:await branchContext(qr.cafe_id),tableNumber:qr.table_number};}
 if(input.organization||input.branchSlug){if(!input.organization||!input.branchSlug)throw new AppError("Kafe adresi eksik.",404);return {cafe:await slugContext(input.organization,input.branchSlug),tableNumber:null};}
 return {cafe:await branchContext(input.branchId||"avlu-moda"),tableNumber:null};
}
export async function signedUser(){
 const user=await getCurrentUser();if(!user)throw new AppError("Hesabınızla giriş yapın.",401);
 await backfillLegacy(db());
 // The configured original owner can bootstrap the platform exactly once.
 // An explicit legacy Avlu membership preserves that owner's original pilot access.
 if(env.ADMIN_EMAIL&&user.email.toLowerCase()===env.ADMIN_EMAIL.toLowerCase()){
  const now=Date.now();await db().batch([
   db().prepare("INSERT INTO platform_admins (user_id,created_at) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM platform_admins)").bind(user.userId,now),
   db().prepare("INSERT OR IGNORE INTO memberships (user_id,organization_id,scope,role,email,created_at) SELECT ?,'org-avlu','*','owner',?,? WHERE changes()=1").bind(user.userId,user.email.toLowerCase(),now),
  ]);
 }
 return user;
}
export async function isPlatformAdmin(userId:string){return !!await db().prepare("SELECT user_id FROM platform_admins WHERE user_id=?").bind(userId).first();}
export async function requirePlatformAdmin(){const user=await signedUser();if(!await isPlatformAdmin(user.userId))throw new AppError("Platform yönetimine erişiminiz yok.",403);return user;}
export async function accessibleBranches(user:AuthenticatedUser):Promise<BranchAccess[]>{
 const {results}=await db().prepare(`SELECT ${columns},MAX(CASE m.role WHEN 'owner' THEN 3 WHEN 'manager' THEN 2 WHEN 'staff' THEN 1 ELSE 0 END) AS level FROM ${joined} JOIN memberships m ON m.organization_id=b.organization_id AND (m.scope='*' OR m.scope=b.id) WHERE m.user_id=? GROUP BY b.id ORDER BY o.name,b.name`).bind(user.userId).all<ContextRow & {level:number}>();
 return results.filter(r=>r.level>0).map(r=>({...context(r),role:(["staff","staff","manager","owner"] as const)[r.level]}));
}
export async function requireAccess(branchId?:string|null,manage=false){const user=await signedUser();const list=await accessibleBranches(user);const cafe=branchId?list.find(b=>b.id===branchId):list[0];if(!cafe||!allowsRole(cafe.role,manage))throw new AppError("Bu şube için yetkiniz yok.",403);return {user,cafe};}
export async function canManageOrganization(user:AuthenticatedUser,organizationId:string){return await isPlatformAdmin(user.userId)||!!await db().prepare("SELECT user_id FROM memberships WHERE user_id=? AND organization_id=? AND scope='*' AND role='owner'").bind(user.userId,organizationId).first();}
export async function requireOrganizationManager(organizationId:string){const user=await signedUser();if(!await canManageOrganization(user,organizationId))throw new AppError("Bu işletmeyi yönetme yetkiniz yok.",403);return user;}
