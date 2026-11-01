import { AppError,DEFAULT_THEME,PLAN_LIMITS,slugify,textValue,tableCountValue } from "../../lib/domain";
import { db,readBody,randomToken,json,failure } from "../../lib/server";
import { signedUser,planExpression } from "../../lib/tenancy";
import { qrStatements } from "../../lib/qr";
// Self-serve: any verified account can open one free business and becomes its owner.
export async function POST(request:Request){try{
 const user=await signedUser(),body=await readBody(request);
 const name=textValue(body.name,"İşletme adı"),branchName=textValue(body.branchName,"Şube adı"),tableCount=tableCountValue(body.tableCount);
 if(tableCount>PLAN_LIMITS.free.tables)throw new AppError(`Ücretsiz planda en fazla ${PLAN_LIMITS.free.tables} masa olabilir.`);
 const owned=await db().prepare(`SELECT o.id FROM memberships m JOIN organizations o ON o.id=m.organization_id WHERE m.user_id=? AND m.scope='*' AND m.role='owner' AND ${planExpression("o.id")}='free' LIMIT 1`).bind(user.userId).first();
 if(owned)throw new AppError("Ücretsiz planda bir işletme açabilirsiniz.",409);
 const base=slugify(name)||"isletme";
 const slug=await db().prepare("SELECT id FROM organizations WHERE slug=?").bind(base).first()?`${base}-${randomToken(3)}`:base;
 const organizationId=randomToken(),branchId=randomToken(),now=Date.now();
 await db().batch([
  db().prepare("INSERT INTO organizations (id,name,slug,created_at) VALUES (?,?,?,?)").bind(organizationId,name,slug,now),
  db().prepare("INSERT INTO branches (id,organization_id,name,slug,table_count,created_at) VALUES (?,?,?,?,?,?)").bind(branchId,organizationId,branchName,slugify(branchName)||"merkez",tableCount,now),
  db().prepare("INSERT INTO branding (organization_id,primary_color,background_color,updated_at) VALUES (?,?,?,?)").bind(organizationId,DEFAULT_THEME.primaryColor,DEFAULT_THEME.backgroundColor,now),
  db().prepare("INSERT INTO organization_plans (organization_id,plan,plan_until,updated_at) VALUES (?,'free',NULL,?)").bind(organizationId,now),
  db().prepare("INSERT INTO memberships (user_id,organization_id,scope,role,email,created_at) VALUES (?,?,'*','owner',?,?)").bind(user.userId,organizationId,user.email.toLowerCase(),now),
  ...qrStatements(branchId,tableCount,now),
 ]);
 return json({organizationId,branchId},201);
}catch(e){return failure(e);}}
