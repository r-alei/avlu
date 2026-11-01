import { AppError,DEFAULT_THEME,emailValue,textValue,slugValue,tableCountValue,validateTheme } from "../../../lib/domain";
import { db,readBody,randomToken,sha256,json,failure } from "../../../lib/server";
import { requirePlatformAdmin,requireOrganizationManager,planExpression,assertPlanAllows } from "../../../lib/tenancy";
import { qrStatements } from "../../../lib/qr";
import { INVITE_TTL } from "../../../lib/invites";
export async function GET(){try{await requirePlatformAdmin();const {results:organizations}=await db().prepare(`SELECT o.id,o.name,o.slug,t.primary_color AS primaryColor,t.background_color AS backgroundColor,CASE WHEN t.logo_key IS NULL THEN NULL ELSE '/api/logo/'||o.id||'?v='||t.updated_at END AS logoUrl,${planExpression("o.id")} AS plan,COALESCE(p.plan,'free') AS storedPlan,p.plan_until AS planUntil FROM organizations o JOIN branding t ON t.organization_id=o.id LEFT JOIN organization_plans p ON p.organization_id=o.id ORDER BY o.created_at DESC`).all();const {results:branches}=await db().prepare("SELECT id,organization_id AS organizationId,name,slug,table_count AS tableCount,(SELECT '/q/'||code FROM qr_links WHERE cafe_id=branches.id ORDER BY table_number LIMIT 1) AS customerPath FROM branches ORDER BY created_at,id").all();return json({organizations,branches});}catch(e){return failure(e);}}
export async function POST(request:Request){try{
 const user=await requirePlatformAdmin(),body=await readBody(request);
 const name=textValue(body.name,"Kafe adı"),slug=slugValue(body.slug),branchName=textValue(body.branchName,"Şube adı"),branchSlug=slugValue(body.branchSlug),tableCount=tableCountValue(body.tableCount),email=emailValue(body.email),theme=validateTheme(body.primaryColor||DEFAULT_THEME.primaryColor,body.backgroundColor||DEFAULT_THEME.backgroundColor);
 if(await db().prepare("SELECT id FROM organizations WHERE slug=?").bind(slug).first())throw new AppError("Bu kafe adresi zaten kullanılıyor.",409);
 const organizationId=randomToken(),branchId=randomToken(),token=randomToken(32),inviteId=randomToken(),now=Date.now();
 await db().batch([
  db().prepare("INSERT INTO organizations (id,name,slug,created_at) VALUES (?,?,?,?)").bind(organizationId,name,slug,now),
  db().prepare("INSERT INTO branches (id,organization_id,name,slug,table_count,created_at) VALUES (?,?,?,?,?,?)").bind(branchId,organizationId,branchName,branchSlug,tableCount,now),
  db().prepare("INSERT INTO branding (organization_id,primary_color,background_color,updated_at) VALUES (?,?,?,?)").bind(organizationId,theme.primaryColor,theme.backgroundColor,now),
  // Businesses you onboard yourself start on premium; self-serve sign-ups start free.
  db().prepare("INSERT INTO organization_plans (organization_id,plan,plan_until,updated_at) VALUES (?,'premium',NULL,?)").bind(organizationId,now),
  db().prepare("INSERT INTO invitations (id,token_hash,organization_id,scope,role,email,created_by,created_at,expires_at) VALUES (?,?,?,'*','owner',?,?,?,?)").bind(inviteId,await sha256(token),organizationId,email,user.userId,now,now+INVITE_TTL),
  ...qrStatements(branchId,tableCount,now),
 ]);
 const firstQr=await db().prepare("SELECT code FROM qr_links WHERE cafe_id=? ORDER BY table_number LIMIT 1").bind(branchId).first<{code:string}>();
 return json({organizationId,branchId,invite:{id:inviteId,token,expiresAt:now+INVITE_TTL},customerPath:firstQr?`/q/${firstQr.code}`:"/"},201);
}catch(e){return failure(e);}}
export async function PATCH(request:Request){try{const body=await readBody(request),id=textValue(body.organizationId,"İşletme",80);await requireOrganizationManager(id);const name=textValue(body.name,"Kafe adı"),theme=validateTheme(body.primaryColor,body.backgroundColor);const exists=await db().prepare("SELECT t.primary_color AS primaryColor,t.background_color AS backgroundColor FROM organizations o JOIN branding t ON t.organization_id=o.id WHERE o.id=?").bind(id).first<{primaryColor:string;backgroundColor:string}>();if(!exists)throw new AppError("İşletme bulunamadı.",404);if(exists.primaryColor!==theme.primaryColor||exists.backgroundColor!==theme.backgroundColor)await assertPlanAllows(id,{branding:true});await db().batch([db().prepare("UPDATE organizations SET name=? WHERE id=?").bind(name,id),db().prepare("UPDATE branding SET primary_color=?,background_color=?,updated_at=? WHERE organization_id=?").bind(theme.primaryColor,theme.backgroundColor,Date.now(),id)]);return json({ok:true});}catch(e){return failure(e);}}
