import { type AuthenticatedUser } from "./auth-user";
import { AppError,emailValue,textValue,type Role } from "./domain";
import { db,randomToken,sha256 } from "./server";
import { canManageOrganization,assertPlanAllows } from "./tenancy";
export const INVITE_TTL=7*24*60*60*1000;
export async function makeInvitation(user:AuthenticatedUser,body:Record<string,unknown>){
 const organizationId=textValue(body.organizationId,"İşletme",80),email=emailValue(body.email);
 const role=body.role as Role;if(!["owner","manager","staff"].includes(role))throw new AppError("Geçerli bir rol seçin.");
 const scope=role==="owner"?"*":textValue(body.branchId,"Şube",80);
 const organization=await db().prepare("SELECT id FROM organizations WHERE id=?").bind(organizationId).first();if(!organization)throw new AppError("İşletme bulunamadı.",404);
 if(scope!=="*"){const branch=await db().prepare("SELECT id FROM branches WHERE id=? AND organization_id=?").bind(scope,organizationId).first();if(!branch)throw new AppError("Şube işletmeye ait değil.");}
 if(!await canManageOrganization(user,organizationId)){
  const manager=scope!=="*"&&role==="staff"&&await db().prepare("SELECT user_id FROM memberships WHERE user_id=? AND organization_id=? AND scope=? AND role='manager'").bind(user.userId,organizationId,scope).first();
  if(!manager)throw new AppError("Bu daveti oluşturma yetkiniz yok.",403);
 }
 await assertPlanAllows(organizationId,{members:true});
 const token=randomToken(32),id=randomToken(),now=Date.now();
 await db().prepare("INSERT INTO invitations (id,token_hash,organization_id,scope,role,email,created_by,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(id,await sha256(token),organizationId,scope,role,email,user.userId,now,now+INVITE_TTL).run();
 return {id,token,expiresAt:now+INVITE_TTL};
}
export async function acceptInvitation(user:AuthenticatedUser,token:unknown){
 if(typeof token!=="string"||!/^[a-f0-9]{64}$/.test(token))throw new AppError("Davet geçersiz.",404);
 const hash=await sha256(token);const invite=await db().prepare("SELECT organization_id,scope,role,email,expires_at,accepted_at,revoked_at FROM invitations WHERE token_hash=?").bind(hash).first<{organization_id:string;scope:string;role:Role;email:string;expires_at:number;accepted_at:number|null;revoked_at:number|null}>();
 if(!invite)throw new AppError("Davet bulunamadı.",404);
 if(invite.revoked_at||invite.accepted_at||invite.expires_at<=Date.now())throw new AppError("Davet kullanılmış, iptal edilmiş veya süresi dolmuş.",410);
 if(user.email.toLowerCase()!==invite.email)throw new AppError("Davet edilen e-posta adresiyle giriş yapın.",403);
 const now=Date.now();const results=await db().batch([
  db().prepare("UPDATE invitations SET accepted_by=?,accepted_at=? WHERE token_hash=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>?").bind(user.userId,now,hash,now),
  db().prepare("INSERT INTO memberships (user_id,organization_id,scope,role,email,created_at) SELECT ?,?,?,?,?,? WHERE changes()=1 ON CONFLICT(user_id,organization_id,scope) DO UPDATE SET role=excluded.role,email=excluded.email").bind(user.userId,invite.organization_id,invite.scope,invite.role,invite.email,now),
 ]);
 if(!results[0].meta.changes)throw new AppError("Davet artık kullanılamıyor.",410);
 const branch=invite.scope==="*"?await db().prepare("SELECT id FROM branches WHERE organization_id=? ORDER BY created_at,id LIMIT 1").bind(invite.organization_id).first<{id:string}>():{id:invite.scope};
 return {branchId:branch?.id};
}
